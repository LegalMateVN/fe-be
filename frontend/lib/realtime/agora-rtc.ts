import type {
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  IMicrophoneAudioTrack,
} from "agora-rtc-sdk-ng";
import type { CallCredential } from "@/types/conversation";

export type CallFailure = "microphone" | "connection";

// Thrown by start() so the panel can say "cho phép micro" rather than a
// generic failure.
export class CallStartError extends Error {
  constructor(readonly kind: CallFailure) {
    super(`call start failed: ${kind}`);
  }
}

export interface VoiceCallCallbacks {
  // The other side's audio arrived, or went away again.
  onRemoteAudio: (present: boolean) => void;
  // The SDK is about to lose its token mid-call (a consultation can run
  // longer than a token lives): hand back a fresh one, or null to let the
  // call drop.
  onTokenExpiring: () => Promise<string | null>;
  onFailed: (reason: CallFailure) => void;
}

// One voice call over Agora RTC (phase2-data-model.md §4, "Gọi điện trong
// phiên"). No Agora type leaves this file, same arrangement as
// AgoraSignaling.
//
// The backend decides the channel, the uid and the token; this only
// carries the microphone and plays what comes back. Whether a call may
// happen at all is never decided here.
export class VoiceCall {
  private client: IAgoraRTCClient | null = null;
  private microphone: IMicrophoneAudioTrack | null = null;

  constructor(private readonly callbacks: VoiceCallCallbacks) {}

  get active(): boolean {
    return this.client !== null;
  }

  async start(credential: CallCredential): Promise<void> {
    if (this.client) return;
    // Imported here rather than at the top so the SDK is only downloaded
    // by a browser that actually places a call.
    const { default: AgoraRTC } = await import("agora-rtc-sdk-ng");
    const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });

    // Listened to before joining: a remote track can be published while
    // the join is still finishing.
    client.on("user-published", (user: IAgoraRTCRemoteUser, kind) => {
      if (kind !== "audio") return;
      void client
        .subscribe(user, "audio")
        .then(() => {
          user.audioTrack?.play();
          this.callbacks.onRemoteAudio(true);
        })
        .catch(() => this.callbacks.onFailed("connection"));
    });
    client.on("user-unpublished", (_user: IAgoraRTCRemoteUser, kind) => {
      if (kind === "audio") this.callbacks.onRemoteAudio(false);
    });
    client.on("user-left", () => this.callbacks.onRemoteAudio(false));
    client.on("token-privilege-will-expire", () => {
      void this.callbacks.onTokenExpiring().then((token) => {
        if (token) return client.renewToken(token);
      });
    });

    try {
      await client.join(
        credential.appId,
        credential.roomId,
        credential.token,
        credential.uid,
      );
    } catch {
      throw new CallStartError("connection");
    }
    this.client = client;

    try {
      this.microphone = await AgoraRTC.createMicrophoneAudioTrack();
      await client.publish([this.microphone]);
    } catch {
      // Joined but mute forever is not a call: leave again, so the row is
      // not left looking like a live one.
      await this.stop();
      throw new CallStartError("microphone");
    }
  }

  async setMuted(muted: boolean): Promise<void> {
    await this.microphone?.setMuted(muted);
  }

  // Safe to call twice, and on a call that never started.
  async stop(): Promise<void> {
    const client = this.client;
    const microphone = this.microphone;
    this.client = null;
    this.microphone = null;
    try {
      microphone?.stop();
      microphone?.close();
      if (client) {
        client.removeAllListeners();
        await client.leave();
      }
    } catch {
      // Leaving a channel that is already gone is not a problem worth
      // showing: the call is over either way.
    }
  }
}
