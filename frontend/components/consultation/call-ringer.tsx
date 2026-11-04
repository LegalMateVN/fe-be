"use client";

import { Loader2, Phone, PhoneIncoming, PhoneOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import { listenForCallChanges } from "@/lib/call-broadcast";
import { openCallWindow } from "@/lib/call-window";
import { interpolate } from "@/lib/i18n/translations";
import { playRing } from "@/lib/ring";
import * as callService from "@/services/call.service";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import type { CurrentCall } from "@/types/conversation";

// A call rings for about a minute, so this has to be short on its own;
// the hint sent with the call makes it immediate on top (see
// ConsultationCallService.ring).
const POLL_INTERVAL_MS = 5_000;

// "Somebody is calling you" (phase2-data-model.md §4, "Gọi điện trong
// phiên") on every page, not only in the chat room — mounted once in the
// root layout, beside the realtime connection it rides on.
//
// Picking up opens the call's own window. That has to happen in the click
// itself, which is why answering does not call the backend here: the
// window is what joins, as it would have if the call had been started
// from the room.
export function CallRinger() {
  const { t } = useTranslation();
  const pathname = usePathname();
  const role = useAuthStore((state) => state.user?.role);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const syncTick = useRealtimeStore((state) => state.syncTick);
  const [incoming, setIncoming] = useState<CurrentCall | null>(null);
  const [busy, setBusy] = useState(false);
  // Turned down with "Để sau": the call is still answerable from the
  // room, it just stops taking over the screen.
  const [dismissed, setDismissed] = useState<number | null>(null);
  // Which call we have already made a sound for, so polling the same one
  // every few seconds does not ring again.
  const rungFor = useRef<number | null>(null);

  // The call window carries its own call; it must not ring at itself.
  const inCallWindow = pathname.startsWith("/call/");
  const watching =
    hasHydrated && !inCallWindow && (role === "user" || role === "lawyer");

  const load = useCallback(() => {
    if (document.visibilityState === "hidden") return;
    callService
      .getCurrentCall()
      .then((current) => {
        // Only a call we have not picked up yet, from the other side.
        const ringing =
          current && !current.call.mine && current.call.answeredAt === null
            ? current
            : null;
        setIncoming(ringing);
      })
      .catch((error) => logStoreError("current call", error));
  }, []);

  useEffect(() => {
    if (!watching) return;
    queueMicrotask(load);
    const timer = setInterval(load, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [watching, load, syncTick]);

  // The call window telling this tab a call started or ended. It is the
  // only such news nobody is rung about — it is our own call — so every
  // screen here refetches on it, the rooms included.
  useEffect(
    () =>
      listenForCallChanges(() => {
        load();
        useRealtimeStore.getState().requestSync();
      }),
    [load],
  );

  const call =
    watching && incoming && incoming.call.callId !== dismissed
      ? incoming
      : null;

  useEffect(() => {
    if (!call || rungFor.current === call.call.callId) return;
    rungFor.current = call.call.callId;
    playRing();
  }, [call]);

  // Ringing gives up on its own; the dialog should go with it rather than
  // wait for the next poll.
  useEffect(() => {
    if (!call) return;
    const left = new Date(call.call.ringingUntil).getTime() - Date.now();
    const timer = setTimeout(load, Math.max(0, left) + 500);
    return () => clearTimeout(timer);
  }, [call, load]);

  const answer = () => {
    if (!call) return;
    // Opened from the click itself, with nothing awaited first, or the
    // popup is blocked. The window is what actually picks the call up.
    openCallWindow(call.conversationSlug);
    setDismissed(call.call.callId);
  };

  const decline = async () => {
    if (!call || busy) return;
    setBusy(true);
    try {
      await callService.endCall(call.consultationSlug);
      setIncoming(null);
    } catch (error) {
      logStoreError("call decline", error);
      load();
    } finally {
      setBusy(false);
    }
  };

  const name = call?.otherParty.isDeleted
    ? t("consultation.deletedAccount")
    : (call?.otherParty.name ?? "");

  return (
    <Dialog
      open={call !== null}
      onOpenChange={(open) => {
        if (!open && call && !busy) setDismissed(call.call.callId);
      }}
    >
      {call && (
        <DialogContent className="sm:max-w-sm" data-testid="call-ringer">
          <DialogHeader>
            <span className="mx-auto flex size-12 animate-pulse items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <PhoneIncoming className="size-6" />
            </span>
            <DialogTitle className="text-center">
              {interpolate(t("call.incoming"), { name })}
            </DialogTitle>
            <DialogDescription className="text-center">
              {call.serviceName}
            </DialogDescription>
          </DialogHeader>

          <div className="flex justify-center">
            <Avatar className="size-20">
              {call.otherParty.avatarUrl ? (
                <AvatarImage src={call.otherParty.avatarUrl} alt={name} />
              ) : null}
              <AvatarFallback className="text-xl">
                {name.charAt(0) || "?"}
              </AvatarFallback>
            </Avatar>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              disabled={busy}
              onClick={() => void decline()}
              data-testid="call-ringer-decline"
            >
              {busy ? <Loader2 className="animate-spin" /> : <PhoneOff />}
              {t("call.decline")}
            </Button>
            <Button
              disabled={busy}
              onClick={answer}
              data-testid="call-ringer-answer"
            >
              <Phone />
              {t("call.answer")}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}
