"use client";

import {
  Loader2,
  Maximize2,
  Phone,
  PhoneIncoming,
  PhoneOff,
  Video,
} from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import type { ActiveCall, CallBlockedReason } from "@/types/conversation";

// The room's side of a call. The call itself happens in its own window
// (lib/call-window.ts, app/call/[slug]), so nothing here touches a
// microphone: this is the strip that says a call is going on and the
// buttons that open — or end — it.

function elapsed(from: string, now: number): string {
  const seconds = Math.max(
    0,
    Math.round((now - new Date(from).getTime()) / 1000),
  );
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(seconds % 60).padStart(2, "0")}`;
}

// A clock for the strip, which is the only thing here that changes by
// itself.
function useTicker(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active]);
  return now;
}

// The two ways to start a call, where a chat app puts them: at the right
// end of the row with the other person's name. Voice and video are the
// same call — the second one simply turns the camera on as it joins.
export function CallHeaderButtons({
  canCall,
  blockedReason,
  activeCall,
  busy,
  onCall,
}: {
  canCall: boolean;
  blockedReason: CallBlockedReason | null;
  activeCall: ActiveCall | null;
  busy: boolean;
  // Opens the call window. Called straight from the click, because a
  // popup opened any later is blocked.
  onCall: (withVideo: boolean) => void;
}) {
  const { t } = useTranslation();

  // A call is already running: its strip is below, so the header stays
  // out of the way.
  if (activeCall) return null;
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
        onClick={() => onCall(false)}
        disabled={busy}
        aria-label={t("call.start")}
        title={t("call.start")}
        data-testid="call-start"
      >
        <Phone />
      </Button>
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={() => onCall(true)}
        disabled={busy}
        aria-label={t("call.startVideo")}
        title={t("call.startVideo")}
        data-testid="call-start-video"
      >
        <Video />
      </Button>
    </span>
  );
}

// What the room says while a call is on: who it is with, how long it has
// been going, and the way back into the window carrying it. Refusing and
// hanging up need no microphone, so they stay here.
export function CallBar({
  activeCall,
  partyName,
  busy,
  error,
  onOpen,
  onHangUp,
}: {
  activeCall: ActiveCall | null;
  partyName: string;
  busy: boolean;
  error: string | null;
  onOpen: () => void;
  onHangUp: () => void;
}) {
  const { t } = useTranslation();
  const now = useTicker(activeCall !== null);
  if (!activeCall) {
    return error ? (
      <p
        role="alert"
        data-testid="call-error"
        className="border-b px-4 py-2 text-sm text-destructive"
      >
        {error}
      </p>
    ) : null;
  }

  const ringing = activeCall.answeredAt === null;
  const incoming = ringing && !activeCall.mine;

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
          <PhoneIncoming className={cn("size-4", incoming && "animate-pulse")} />
        ) : (
          <Phone className="size-4" />
        )}
        <span className="truncate">
          {ringing
            ? activeCall.mine
              ? t("call.calling")
              : interpolate(t("call.incoming"), { name: partyName })
            : `${t("call.inCall")} · ${elapsed(activeCall.answeredAt!, now)}`}
        </span>
      </span>

      {incoming ? (
        <Button
          type="button"
          size="sm"
          onClick={onOpen}
          disabled={busy}
          data-testid="call-answer"
        >
          <Phone />
          {t("call.answer")}
        </Button>
      ) : (
        // Our own ringing call, or one being talked in: either way the
        // window is where it is happening.
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onOpen}
          disabled={busy}
          data-testid="call-open-window"
        >
          <Maximize2 />
          {t("call.openWindow")}
        </Button>
      )}

      <Button
        type="button"
        size="sm"
        variant="destructive"
        onClick={onHangUp}
        disabled={busy}
        data-testid="call-hangup"
      >
        {busy ? <Loader2 className="animate-spin" /> : <PhoneOff />}
        {incoming ? t("call.decline") : t("call.hangUp")}
      </Button>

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
