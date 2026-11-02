"use client";

import {
  Loader2,
  Mic,
  MicOff,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage, logStoreError } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import { CallStartError, VoiceCall } from "@/lib/realtime/agora-rtc";
import { playRing } from "@/lib/ring";
import * as callService from "@/services/call.service";
import type { ActiveCall, CallBlockedReason } from "@/types/conversation";

interface CallPanelProps {
  // null when the room has no consultation to call in.
  consultationSlug: string | null;
  partyName: string;
  canCall: boolean;
  blockedReason: CallBlockedReason | null;
  activeCall: ActiveCall | null;
  // Refetches the room: every state change is read back from the backend,
  // never assumed here.
  onChanged: () => void;
}

function elapsed(from: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - new Date(from).getTime()) / 1000));
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

// The voice call of the consultation this room is in
// (phase2-data-model.md §4, "Gọi điện trong phiên").
//
// The backend owns the call: who is calling, whether it was answered and
// when it stops ringing all come from the room, which already refetches
// after a realtime hint. This component only carries the microphone and
// the buttons — so a call picked up on another device, or ended by the
// sweep cron, is reflected here without any special case.
export function CallPanel({
  consultationSlug,
  partyName,
  canCall,
  blockedReason,
  activeCall,
  onChanged,
}: CallPanelProps) {
  const { t } = useTranslation();
  const voiceRef = useRef<VoiceCall | null>(null);
  // Whether OUR microphone is in the channel. Separate from activeCall,
  // which is the call's state on the server: after a reload the call is
  // live but this tab is not in it.
  const [joined, setJoined] = useState(false);
  const [muted, setMuted] = useState(false);
  // Our camera, and whether the other side has one on. Both are optional:
  // a call is sound first, and a refused camera never ends the call.
  const [cameraOn, setCameraOn] = useState(false);
  const [remoteVideo, setRemoteVideo] = useState(false);
  const [busy, setBusy] = useState<"connect" | "end" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  // Which call we have already made a sound for, so refetching the room
  // every few seconds does not ring again.
  const rungFor = useRef<number | null>(null);

  const voice = useCallback((): VoiceCall => {
    voiceRef.current ??= new VoiceCall({
      onRemoteAudio: () => undefined,
      onRemoteVideo: setRemoteVideo,
      // A consultation can outlive a token; the same request issues the
      // next one.
      onTokenExpiring: async () => {
        if (!consultationSlug) return null;
        try {
          return (await callService.joinCall(consultationSlug)).token;
        } catch (caught) {
          logStoreError("call token renew", caught);
          return null;
        }
      },
      onFailed: () => setError(t("call.failed")),
    });
    return voiceRef.current;
  }, [consultationSlug, t]);

  const leaveChannel = useCallback(async () => {
    await voiceRef.current?.stop();
    setJoined(false);
    setMuted(false);
    setCameraOn(false);
    setRemoteVideo(false);
  }, []);

  // Leaving the room (or the page) must not leave a microphone open.
  useEffect(() => () => void voiceRef.current?.stop(), []);

  // The call ended somewhere else: the other side hung up, or the sweep
  // closed it. Our media follows the server's word.
  //
  // queueMicrotask, not a direct call: dropping the channel sets state,
  // and doing that straight from an effect body cascades renders (the
  // same pattern as the other pages).
  useEffect(() => {
    if (!activeCall && joined) queueMicrotask(() => void leaveChannel());
  }, [activeCall, joined, leaveChannel]);

  // One ring per incoming call, like the instant-request dialog.
  useEffect(() => {
    if (!activeCall || activeCall.mine || activeCall.answeredAt) return;
    if (rungFor.current === activeCall.callId) return;
    rungFor.current = activeCall.callId;
    playRing();
  }, [activeCall]);

  const ringing = activeCall !== null && activeCall.answeredAt === null;
  const talking = activeCall?.answeredAt ?? null;

  // Drives the ringing countdown and the in-call clock.
  useEffect(() => {
    if (!activeCall) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [activeCall]);

  const hangUp = useCallback(async () => {
    if (!consultationSlug) return;
    setBusy("end");
    await leaveChannel();
    try {
      await callService.endCall(consultationSlug);
    } catch (caught) {
      logStoreError("call end", caught);
    } finally {
      setBusy(null);
      onChanged();
    }
  }, [consultationSlug, leaveChannel, onChanged]);

  // Our own ringing gave up: the backend would close it on its next sweep
  // anyway, this just makes it prompt (and records it as the caller
  // giving up rather than a call that rang out).
  useEffect(() => {
    if (!activeCall?.mine || activeCall.answeredAt || busy) return;
    const left = new Date(activeCall.ringingUntil).getTime() - Date.now();
    const timer = setTimeout(() => void hangUp(), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [activeCall, busy, hangUp]);

  const connect = async () => {
    if (!consultationSlug || busy) return;
    setBusy("connect");
    setError(null);
    try {
      const credential = await callService.joinCall(consultationSlug);
      await voice().start(credential);
      setJoined(true);
      onChanged();
    } catch (caught) {
      if (caught instanceof CallStartError) {
        setError(
          t(caught.kind === "microphone" ? "call.micDenied" : "call.failed"),
        );
        // The call exists on the server but we cannot speak in it, so take
        // it down instead of leaving the other side ringing.
        setBusy(null);
        await hangUp();
        return;
      }
      logStoreError("call join", caught);
      setError(getApiErrorMessage(caught) ?? t("call.failed"));
      onChanged();
    } finally {
      setBusy(null);
    }
  };

  const toggleMute = async () => {
    const next = !muted;
    setMuted(next);
    await voiceRef.current?.setMuted(next);
  };

  // Turning the camera on can be refused on its own; the call carries on
  // with sound when it is.
  const toggleCamera = async () => {
    const next = !cameraOn;
    try {
      await voiceRef.current?.setCameraOn(next);
      setCameraOn(next);
      setError(null);
    } catch (caught) {
      setCameraOn(false);
      setError(
        caught instanceof CallStartError && caught.kind === "camera"
          ? t("call.cameraDenied")
          : t("call.failed"),
      );
    }
  };

  // Nothing to show: a chat-only consultation, or none in progress.
  if (!consultationSlug) return null;
  if (!activeCall && !canCall) {
    // The one case worth a word: the service does include calls, but the
    // deployment has no Agora account, so the button would lie.
    if (blockedReason !== "calls_unavailable") return null;
    return (
      <p
        data-testid="call-unavailable"
        className="border-b px-4 py-2 text-xs text-muted-foreground"
      >
        {t("call.unavailable")}
      </p>
    );
  }

  return (
    <div
      data-testid="call-panel"
      className="flex flex-wrap items-center gap-2 border-b px-4 py-2"
    >
      {!activeCall ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void connect()}
          disabled={busy !== null}
          data-testid="call-start"
        >
          {busy === "connect" ? (
            <Loader2 className="animate-spin" />
          ) : (
            <Phone />
          )}
          {t("call.start")}
        </Button>
      ) : null}

      {activeCall ? (
        <span
          data-testid="call-status"
          className="flex min-w-0 flex-1 items-center gap-2 text-sm"
        >
          {ringing ? (
            <PhoneIncoming
              className={activeCall.mine ? "size-4" : "size-4 animate-pulse"}
            />
          ) : (
            <Phone className="size-4" />
          )}
          <span className="truncate">
            {ringing
              ? activeCall.mine
                ? t("call.calling")
                : interpolate(t("call.incoming"), { name: partyName })
              : joined
                ? `${t("call.inCall")} · ${elapsed(talking!, now)}`
                : t("call.rejoin")}
          </span>
          {muted ? (
            <span className="text-xs text-muted-foreground">
              {t("call.muted")}
            </span>
          ) : null}
        </span>
      ) : null}

      {ringing && !activeCall!.mine ? (
        <Button
          type="button"
          size="sm"
          onClick={() => void connect()}
          disabled={busy !== null}
          data-testid="call-answer"
        >
          {busy === "connect" ? <Loader2 className="animate-spin" /> : <Phone />}
          {t("call.answer")}
        </Button>
      ) : null}

      {talking && !joined ? (
        <Button
          type="button"
          size="sm"
          onClick={() => void connect()}
          disabled={busy !== null}
          data-testid="call-rejoin"
        >
          {busy === "connect" ? <Loader2 className="animate-spin" /> : <Phone />}
          {t("call.rejoin")}
        </Button>
      ) : null}

      {joined ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void toggleMute()}
          aria-label={t(muted ? "call.unmute" : "call.mute")}
          data-testid="call-mute"
        >
          {muted ? <MicOff /> : <Mic />}
        </Button>
      ) : null}

      {joined ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => void toggleCamera()}
          aria-label={t(cameraOn ? "call.cameraOff" : "call.cameraOn")}
          data-testid="call-camera"
        >
          {cameraOn ? <Video /> : <VideoOff />}
        </Button>
      ) : null}

      {activeCall ? (
        <Button
          type="button"
          size="sm"
          variant="destructive"
          onClick={() => void hangUp()}
          disabled={busy !== null}
          data-testid="call-hangup"
        >
          {busy === "end" ? <Loader2 className="animate-spin" /> : <PhoneOff />}
          {ringing && !activeCall.mine ? t("call.decline") : t("call.hangUp")}
        </Button>
      ) : null}

      {joined && (cameraOn || remoteVideo) ? (
        <div
          data-testid="call-video"
          className="relative mt-2 w-full overflow-hidden rounded-xl bg-black"
        >
          {/* The other side fills the frame; ours sits in the corner, the
              way every call app does it. Each <div> is handed to the SDK
              to draw into — no React child ever touches a media track. */}
          <div
            ref={(element) => voiceRef.current?.attachRemoteVideo(element)}
            className="aspect-video w-full"
          />
          {!remoteVideo ? (
            <p className="absolute inset-0 flex items-center justify-center text-xs text-white/70">
              {t("call.cameraOtherOff")}
            </p>
          ) : null}
          {cameraOn ? (
            <div
              ref={(element) => voiceRef.current?.attachLocalVideo(element)}
              className="absolute right-2 bottom-2 h-20 w-28 overflow-hidden rounded-lg border border-white/20 bg-black"
            />
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          data-testid="call-error"
          className="w-full text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
