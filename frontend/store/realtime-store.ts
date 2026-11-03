import { create } from "zustand";
import { logStoreError } from "@/lib/api-error";
import { AgoraSignaling } from "@/lib/realtime/agora-signaling";
import { HintVerifier } from "@/lib/realtime/hint";
import * as conversationService from "@/services/conversation.service";
import * as realtimeService from "@/services/realtime.service";
import type { RealtimeSession } from "@/types/conversation";

// Each TAB gets its own id, because Agora Signaling allows one connection
// per identity: with one id per browser, a second tab would kick the
// first off and they would fight. sessionStorage is per tab, which is
// exactly the lifetime we want.
const DEVICE_KEY = "legalmate.realtime.deviceId";

function tabDeviceId(): string {
  const existing = sessionStorage.getItem(DEVICE_KEY);
  if (existing) return existing;
  const created = crypto.randomUUID();
  sessionStorage.setItem(DEVICE_KEY, created);
  return created;
}

interface RealtimeState {
  deviceId: string | null;
  session: RealtimeSession | null;
  // True only while Agora Signaling is actually connected. False means
  // the polling fallback is carrying the chat.
  connected: boolean;
  // Bumped whenever something may have changed: a verified hint, a
  // (re)connection, or the poll timer. Screens watch it and refetch.
  syncTick: number;
  unreadMessages: number;
  // Threads this tab has just read, and how many unread messages each one
  // was holding when it was opened. The server has been told, but the
  // answer and the next refetch are still on their way, so the dot and
  // the badge hide that much in the meantime (selectUnreadMessages,
  // isThreadRead) instead of staying lit while the reader is looking
  // straight at the message. Keyed by conversation slug.
  readThreads: Record<string, number>;
  markThreadRead: (slug: string, unread: number) => void;
  // Called with what a fresh fetch says the thread holds. A number other
  // than the one being hidden means the server has already applied the
  // read — either it dropped to nothing, or what is there now arrived
  // afterwards and deserves its dot — so the pretence goes. Only an
  // unchanged number means the answer is still on its way.
  settleThreadRead: (slug: string, serverUnread: number) => void;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  requestSync: () => void;
  refreshUnread: () => Promise<void>;
}

// The badge to show: what the server last counted, less what the reader
// has already opened. Subtracted rather than overwritten, so a refresh
// that was in flight when the thread was opened cannot light the badge
// back up.
export function selectUnreadMessages(state: RealtimeState): number {
  const read = Object.values(state.readThreads).reduce(
    (total, count) => total + count,
    0,
  );
  return Math.max(0, state.unreadMessages - read);
}

export function isThreadRead(state: RealtimeState, slug: string): boolean {
  return slug in state.readThreads;
}

// Everything in this module lives outside the store so React never
// re-renders because of it.
let signaling: AgoraSignaling | null = null;
let verifier: HintVerifier | null = null;
let heartbeat: ReturnType<typeof setInterval> | null = null;
let poll: ReturnType<typeof setInterval> | null = null;
let starting: Promise<void> | null = null;
// Agora's clock, as the token endpoint reported it, so a hint's expiry is
// judged against the server rather than a wrong local clock.
let serverOffsetMs = 0;

// This tab's realtime connection (phase2-data-model.md §4, realtime).
//
// Agora only ever delivers a signed, content-free "come and sync" hint;
// the messages themselves always come from the backend over REST. With
// Agora switched off (or unreachable), the poll timer alone does the same
// job a little later, so chat never depends on it.
export const useRealtimeStore = create<RealtimeState>((set, get) => ({
  deviceId: null,
  session: null,
  connected: false,
  syncTick: 0,
  unreadMessages: 0,
  readThreads: {},

  // Registers this tab, then connects to Agora if the backend says it is
  // configured. Safe to call more than once.
  start: async () => {
    if (get().deviceId) return;
    if (starting) return starting;
    starting = (async () => {
      const deviceId = tabDeviceId();
      const session = await realtimeService.registerDevice(deviceId);
      set({ deviceId, session });
      void get().refreshUnread();
      get().requestSync();

      // The heartbeat keeps this tab routable, and a lawyer online.
      heartbeat = setInterval(() => {
        void realtimeService
          .registerDevice(deviceId)
          .catch((error) => logStoreError("realtime heartbeat", error));
      }, session.heartbeatIntervalMs);

      // Runs whether or not Agora is connected: it is the fallback, and
      // the safety net for a hint that never arrived.
      poll = setInterval(() => {
        if (document.visibilityState === "hidden") return;
        get().requestSync();
      }, session.pollIntervalMs);

      if (!session.realtimeEnabled) return;
      verifier = new HintVerifier(realtimeService.getHintVerificationKey);
      signaling = new AgoraSignaling(
        async () => {
          const credential =
            await realtimeService.getSignalingToken(deviceId);
          serverOffsetMs =
            new Date(credential.serverTime).getTime() - Date.now();
          return credential;
        },
        {
          onDirectMessage: (payload, rtmUserId) => {
            void (async () => {
              const nowSeconds = Math.floor(
                (Date.now() + serverOffsetMs) / 1000,
              );
              // A hint carries nothing; only a valid, unseen one is worth
              // a round trip.
              if (await verifier!.accept(payload, rtmUserId, nowSeconds)) {
                get().requestSync();
              }
            })();
          },
          onConnected: () => {
            // Hints may have been missed while away.
            set({ connected: true });
            get().requestSync();
          },
          onDisconnected: () => set({ connected: false }),
        },
      );
      try {
        await signaling.start();
      } catch (error) {
        // Chat keeps working on the poll timer.
        logStoreError("realtime signaling", error);
        set({ connected: false });
      }
    })();
    try {
      await starting;
    } finally {
      starting = null;
    }
  },

  stop: async () => {
    const { deviceId } = get();
    if (heartbeat) clearInterval(heartbeat);
    if (poll) clearInterval(poll);
    heartbeat = null;
    poll = null;
    verifier = null;
    const client = signaling;
    signaling = null;
    set({
      deviceId: null,
      session: null,
      connected: false,
      unreadMessages: 0,
      readThreads: {},
    });
    if (client) await client.stop();
    if (deviceId) {
      await realtimeService
        .forgetDevice(deviceId)
        .catch((error) => logStoreError("realtime unregister", error));
    }
  },

  // Tells every open screen to refetch what it shows.
  requestSync: () => {
    set((state) => ({ syncTick: state.syncTick + 1 }));
    void get().refreshUnread();
  },

  markThreadRead: (slug, unread) => {
    if (unread <= 0) return;
    set((state) =>
      slug in state.readThreads
        ? state
        : { readThreads: { ...state.readThreads, [slug]: unread } },
    );
  },

  settleThreadRead: (slug, serverUnread) => {
    set((state) => {
      const hidden = state.readThreads[slug];
      if (hidden === undefined || hidden === serverUnread) return state;
      const rest = { ...state.readThreads };
      delete rest[slug];
      return { readThreads: rest };
    });
  },

  refreshUnread: async () => {
    try {
      set({ unreadMessages: await conversationService.getUnreadMessageCount() });
    } catch (error) {
      logStoreError("unread messages", error);
    }
  },
}));
