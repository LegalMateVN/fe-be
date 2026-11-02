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

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import type { CallBlockedReason } from "@/types/conversation";
import type { Call } from "./use-call";

function elapsed(from: string, now: number): string {
  const seconds = Math.max(
    0,
    Math.round((now - new Date(from).getTime()) / 1000),
  );
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

// The two ways to start a call, where a chat app puts them: at the right
// end of the row with the other person's name. Voice and video are the
// same call — the second one simply turns the camera on as it joins.
export function CallHeaderButtons({
  call,
  canCall,
  blockedReason,
}: {
  call: Call;
  canCall: boolean;
  blockedReason: CallBlockedReason | null;
}) {
  const { t } = useTranslation();

  // A call is already running: its controls live in the bar below, so the
  // header stays out of the way.
  if (call.activeCall) return null;
  if (!canCall) {
    // The one case worth a word: this consultation could be called, the
    // deployment just has no Agora account.
    return blockedReason === "calls_unavailable" ? (
      <span
        data-testid="call-unavailable"
        className="text-xs text-muted-foreground"
      >
        {t("call.unavailable")}
      </span>
    ) : null;
  }

  return (
    <span className="flex items-center gap-1">
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={() => void call.connect(false)}
        disabled={call.busy !== null}
        aria-label={t("call.start")}
        title={t("call.start")}
        data-testid="call-start"
      >
        {call.busy === "connect" ? (
          <Loader2 className="animate-spin" />
        ) : (
          <Phone />
        )}
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={() => void call.connect(true)}
        disabled={call.busy !== null}
        aria-label={t("call.startVideo")}
        title={t("call.startVideo")}
        data-testid="call-start-video"
      >
        <Video />
      </Button>
    </span>
  );
}

// The call itself: who is on it, how long for, and the handful of things
// you can do while it runs. Nothing here when there is no call.
export function CallBar({
  call,
  partyName,
}: {
  call: Call;
  partyName: string;
}) {
  const { t } = useTranslation();
  const { activeCall, ringing, talking, joined } = call;
  if (!activeCall) {
    return call.error ? (
      <p
        role="alert"
        data-testid="call-error"
        className="border-b px-4 py-2 text-sm text-destructive"
      >
        {call.error}
      </p>
    ) : null;
  }

  return (
    <div
      data-testid="call-panel"
      className="flex flex-wrap items-center gap-2 border-b px-4 py-2"
    >
      <span
        data-testid="call-status"
        className="flex min-w-0 flex-1 items-center gap-2 text-sm"
      >
        {ringing ? (
          <PhoneIncoming
            className={cn("size-4", !activeCall.mine && "animate-pulse")}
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
              ? `${t("call.inCall")} · ${elapsed(talking!, call.now)}`
              : t("call.rejoin")}
        </span>
        {call.muted ? (
          <span className="text-xs text-muted-foreground">
            {t("call.muted")}
          </span>
        ) : null}
      </span>

      {ringing && !activeCall.mine ? (
        <Button
          type="button"
          size="sm"
          onClick={() => void call.connect(false)}
          disabled={call.busy !== null}
          data-testid="call-answer"
        >
          {call.busy === "connect" ? <Loader2 className="animate-spin" /> : <Phone />}
          {t("call.answer")}
        </Button>
      ) : null}

      {talking && !joined ? (
        <Button
          type="button"
          size="sm"
          onClick={() => void call.connect(false)}
          disabled={call.busy !== null}
          data-testid="call-rejoin"
        >
          {call.busy === "connect" ? <Loader2 className="animate-spin" /> : <Phone />}
          {t("call.rejoin")}
        </Button>
      ) : null}

      {joined ? (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void call.toggleMute()}
            aria-label={t(call.muted ? "call.unmute" : "call.mute")}
            data-testid="call-mute"
          >
            {call.muted ? <MicOff /> : <Mic />}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void call.toggleCamera()}
            aria-label={t(call.cameraOn ? "call.cameraOff" : "call.cameraOn")}
            data-testid="call-camera"
          >
            {call.cameraOn ? <Video /> : <VideoOff />}
          </Button>
        </>
      ) : null}

      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={() => void call.hangUp()}
        disabled={call.busy !== null}
        data-testid="call-hangup"
      >
        {call.busy === "end" ? <Loader2 className="animate-spin" /> : <PhoneOff />}
        {ringing && !activeCall.mine ? t("call.decline") : t("call.hangUp")}
      </Button>

      {call.error ? (
        <p
          role="alert"
          data-testid="call-error"
          className="w-full text-sm text-destructive"
        >
          {call.error}
        </p>
      ) : null}
    </div>
  );
}

// The pictures, drawn by the SDK into elements we hand it. Only mounted
// when somebody actually has a camera on, so a voice call looks like a
// voice call.
export function CallVideo({ call }: { call: Call }) {
  const { t } = useTranslation();
  if (!call.joined || (!call.cameraOn && !call.remoteVideo)) return null;

  return (
    <div
      data-testid="call-video"
      className="relative border-b bg-black"
    >
      <div
        ref={(element) => call.attachRemoteVideo(element)}
        className="mx-auto aspect-video max-h-[46vh] w-full"
      />
      {!call.remoteVideo ? (
        <p className="absolute inset-0 flex items-center justify-center text-xs text-white/70">
          {t("call.cameraOtherOff")}
        </p>
      ) : null}
      {call.cameraOn ? (
        <div
          ref={(element) => call.attachLocalVideo(element)}
          className="absolute right-3 bottom-3 h-24 w-32 overflow-hidden rounded-lg border border-white/20 bg-black"
        />
      ) : null}
    </div>
  );
}
