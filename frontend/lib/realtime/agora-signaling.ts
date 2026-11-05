import type { RTMClient, RTMEvents } from "agora-rtm-sdk";
import type { SignalingToken } from "@/types/conversation";

export interface SignalingCallbacks {
  // A direct (user-channel) message arrived. The caller verifies it.
  onDirectMessage: (payload: string, rtmUserId: string) => void;
  // Logged in, or logged in again after a drop: hints may have been
  // missed, so reconcile.
  onConnected: () => void;
  onDisconnected: () => void;
}

// Agora Signaling (RTM 2.x) as a transport for the backend's hints only
// (phase2-data-model.md §4, realtime). No message content ever travels
// through it, and no Agora type leaves this file.
//
// The SDK allows one connection per identity, which is why each tab logs
// in under its own identity (its deviceId). It reconnects by itself; this
// wrapper renews the token before it expires and logs in again when the
// link fails for good.
export class AgoraSignaling {
  private client: RTMClient | null = null;
  private rtmUserId: string | null = null;
  private stopped = false;
  private reloginTried = false;

  constructor(
    private readonly fetchToken: () => Promise<SignalingToken>,
    private readonly callbacks: SignalingCallbacks,
  ) {}

  get userId(): string | null {
    return this.rtmUserId;
  }

  async start(): Promise<void> {
    this.stopped = false;
    if (this.client) return;
    const credential = await this.fetchToken();
    // Imported here rather than at the top so the SDK is only downloaded
    // by a browser that actually has Agora turned on.
    //
    // The constructor only exists on the default export (`AgoraRTM.RTM`):
    // the named `RTMClient` is a type, so importing it as a value gives
    // undefined and `new` throws "is not a constructor" — which looked
    // exactly like Agora being switched off, since chat just carried on
    // polling.
    const { default: AgoraRTM } = await import("agora-rtm-sdk");
    const client = new AgoraRTM.RTM(
      credential.appId,
      credential.rtmUserId,
    ) as RTMClient;
    this.client = client;
    this.rtmUserId = credential.rtmUserId;

    // Listened to immediately: RTM events are global and some arrive
    // during login.
    client.addEventListener("message", (event: RTMEvents.MessageEvent) => {
      // Only a direct message can be a hint for us.
      if (event.channelType !== "USER") return;
      const payload =
        typeof event.message === "string"
          ? event.message
          : new TextDecoder().decode(event.message);
      if (this.rtmUserId) {
        this.callbacks.onDirectMessage(payload, this.rtmUserId);
      }
    });
    client.addEventListener("tokenPrivilegeWillExpire", () => {
      void this.renew();
    });
    client.addEventListener("linkState", (event: RTMEvents.LinkStateEvent) => {
      if (event.currentState === "CONNECTED") {
        this.reloginTried = false;
        this.callbacks.onConnected();
        return;
      }
      this.callbacks.onDisconnected();
      // One retry with a fresh token, so a lasting failure does not spin.
      if (event.currentState === "FAILED" && !this.reloginTried && !this.stopped) {
        this.reloginTried = true;
        void this.restart();
      }
    });

    await client.login({ token: credential.token });
  }

  async stop(): Promise<void> {
    this.stopped = true;
    const client = this.client;
    this.client = null;
    this.rtmUserId = null;
    if (!client) return;
    try {
      await client.logout();
    } catch {
      // Already gone; nothing to do.
    }
  }

  private async renew(): Promise<void> {
    if (!this.client || this.stopped) return;
    try {
      const credential = await this.fetchToken();
      await this.client.renewToken(credential.token);
    } catch {
      // The next FAILED link state logs in again with a fresh token.
    }
  }

  private async restart(): Promise<void> {
    await this.stop();
    this.stopped = false;
    try {
      await this.start();
    } catch {
      // Staying on the polling fallback is a working chat, just not
      // instant.
    }
  }
}
