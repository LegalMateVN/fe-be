import type {
  IAgoraRTCClient,
  IAgoraRTCRemoteUser,
  ICameraVideoTrack,
  IMicrophoneAudioTrack,
  IRemoteVideoTrack,
} from "agora-rtc-sdk-ng";
import type { CallCredential } from "@/types/conversation";

export type CallFailure = "microphone" | "camera" | "connection";

// How the other side's picture sits in the window: whole (the space around
// it filled with the same picture blurred), or filling it with the edges
// cut off.
export type VideoFit = "contain" | "cover";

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
  // The other side turned their microphone off or on (the app's mute
  // button, or this page's).
  onRemoteMuted: (muted: boolean) => void;
  // The other side turned their camera on or off. The track itself never
  // leaves this file: the panel hands over an element to draw into.
  onRemoteVideo: (present: boolean) => void;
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
  private camera: ICameraVideoTrack | null = null;
  private remoteVideo: IRemoteVideoTrack | null = null;
  // Where each picture should be drawn. Kept because a track and its
  // element arrive in either order: a camera can be switched on before the
  // tile has mounted, and a remote track can turn up after it has.
  private localView: HTMLElement | null = null;
  private remoteView: HTMLElement | null = null;
  // A plain <video> under the remote picture, showing the same track
  // blurred where the picture shown whole leaves space.
  private remoteBackdrop: HTMLVideoElement | null = null;
  private remoteFit: VideoFit = "contain";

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
      void client
        .subscribe(user, kind)
        .then(() => {
          if (kind === "audio") {
            user.audioTrack?.play();
            this.callbacks.onRemoteAudio(true);
            this.callbacks.onRemoteMuted(false);
            return;
          }
          this.remoteVideo = user.videoTrack ?? null;
          this.drawRemote();
          this.callbacks.onRemoteVideo(this.remoteVideo !== null);
        })
        .catch(() => this.callbacks.onFailed("connection"));
    });
    client.on("user-unpublished", (_user: IAgoraRTCRemoteUser, kind) => {
      if (kind === "video") this.clearBackdrop();
      if (kind === "audio") {
        // Still in the call but no sound: their microphone is off. (The
        // app's mute stops sending; leaving is "user-left" below.)
        this.callbacks.onRemoteAudio(false);
        this.callbacks.onRemoteMuted(true);
        return;
      }
      this.remoteVideo = null;
      this.callbacks.onRemoteVideo(false);
    });
    client.on("user-left", () => {
      this.remoteVideo = null;
      this.clearBackdrop();
      this.callbacks.onRemoteAudio(false);
      this.callbacks.onRemoteMuted(false);
      this.callbacks.onRemoteVideo(false);
    });
    // A microphone muted while still published (this page's own mute
    // button on the other side) arrives as an update rather than an
    // unpublish.
    client.on("user-info-updated", (_uid, message: string) => {
      if (message === "mute-audio") this.callbacks.onRemoteMuted(true);
      if (message === "unmute-audio") this.callbacks.onRemoteMuted(false);
    });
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

  // The camera is optional and stays that way: a refused camera leaves the
  // call running on sound alone, unlike a refused microphone.
  async setCameraOn(on: boolean): Promise<void> {
    const client = this.client;
    if (!client) return;
    if (!on) {
      const camera = this.camera;
      this.camera = null;
      if (camera) {
        await client.unpublish([camera]).catch(() => undefined);
        camera.stop();
        camera.close();
      }
      return;
    }
    if (this.camera) return;
    const { default: AgoraRTC } = await import("agora-rtc-sdk-ng");
    try {
      this.camera = await AgoraRTC.createCameraVideoTrack();
      await client.publish([this.camera]);
      this.drawLocal();
    } catch {
      this.camera = null;
      throw new CallStartError("camera");
    }
  }

  // The panel hands over the elements once they are on screen; passing
  // null (the tile unmounted) just stops drawing there.
  attachLocalVideo(element: HTMLElement | null): void {
    this.localView = element;
    this.drawLocal();
  }

  attachRemoteVideo(element: HTMLElement | null): void {
    this.remoteView = element;
    this.drawRemote();
  }

  attachRemoteBackdrop(element: HTMLVideoElement | null): void {
    this.remoteBackdrop = element;
    this.drawBackdrop();
  }

  // Whole or filling (a double click on the picture).
  setRemoteFit(fit: VideoFit): void {
    if (fit === this.remoteFit) return;
    this.remoteFit = fit;
    // The SDK takes the fit when it starts playing, so play again.
    this.remoteVideo?.stop();
    this.drawRemote();
  }

  private drawLocal(): void {
    if (this.localView && this.camera) this.camera.play(this.localView);
  }

  // Whole by default rather than filling the window: a phone held upright
  // sends a tall picture, and filling a wide window would cut off the top
  // and bottom (the face).
  private drawRemote(): void {
    if (this.remoteView && this.remoteVideo) {
      this.remoteVideo.play(this.remoteView, { fit: this.remoteFit });
    }
    this.drawBackdrop();
  }

  private drawBackdrop(): void {
    const backdrop = this.remoteBackdrop;
    const track = this.remoteVideo?.getMediaStreamTrack();
    if (!backdrop) return;
    if (!track) {
      this.clearBackdrop();
      return;
    }
    const current = backdrop.srcObject;
    if (current instanceof MediaStream && current.getVideoTracks()[0] === track) {
      return;
    }
    backdrop.srcObject = new MediaStream([track]);
    void backdrop.play().catch(() => undefined);
  }

  private clearBackdrop(): void {
    if (this.remoteBackdrop) this.remoteBackdrop.srcObject = null;
  }

  // Safe to call twice, and on a call that never started.
  async stop(): Promise<void> {
    const client = this.client;
    const microphone = this.microphone;
    const camera = this.camera;
    this.client = null;
    this.microphone = null;
    this.camera = null;
    this.remoteVideo = null;
    this.clearBackdrop();
    this.localView = null;
    this.remoteView = null;
    this.remoteBackdrop = null;
    try {
      microphone?.stop();
      microphone?.close();
      camera?.stop();
      camera?.close();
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
