"use client";

import {
  Loader2,
  Mic,
  MicOff,
  PhoneOff,
  Video,
  VideoOff,
} from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, use, useCallback, useEffect, useRef, useState } from "react";

import { useCall } from "@/components/consultation/use-call";
import { countdownText, useRoomClosing } from "@/components/consultation/use-room-closing";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { logStoreError } from "@/lib/api-error";
import { announceCallChanged } from "@/lib/call-broadcast";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import * as callService from "@/services/call.service";
import * as conversationService from "@/services/conversation.service";
import { useAuthStore } from "@/store/auth-store";
import { useRealtimeStore } from "@/store/realtime-store";
import type { ChatRoom } from "@/types/conversation";

// The call's own window (phase2-data-model.md §4, "Gọi điện trong
// phiên"), opened by lib/call-window.ts: no header, no footer, nothing of
// the site — the other person fills it and we sit in the corner, the way
// a call looks everywhere else.
//
// It is a page rather than a modal so it can be a real window: the
// conversation carries on behind it, and closing it is hanging up.
export default function CallWindowPage({ params }: PageProps<"/call/[slug]">) {
  const { slug } = use(params);
  return (
    // useSearchParams needs a Suspense boundary for the static build.
    <Suspense fallback={null}>
      <CallWindow conversationSlug={slug} />
    </Suspense>
  );
}

function CallWindow({ conversationSlug }: { conversationSlug: string }) {
  const { t } = useTranslation();
  const token = useAuthStore((state) => state.token);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const syncTick = useRealtimeStore((state) => state.syncTick);
  // "Gọi video" opens straight into video; the camera can still be turned
  // off once inside.
  const withVideo = useSearchParams().get("video") === "1";
  const [room, setRoom] = useState<ChatRoom | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // The call was live in this window and is now over — told apart from
  // "no call yet", which is what we arrived to start.
  const [over, setOver] = useState(false);

  const load = useCallback(async () => {
    try {
      setRoom(await conversationService.getChatRoom(conversationSlug));
    } catch (caught) {
      logStoreError("call room", caught);
      setLoadFailed(true);
    }
  }, [conversationSlug]);

  useEffect(() => {
    if (!hasHydrated || !token) return;
    queueMicrotask(load);
  }, [hasHydrated, token, load, syncTick]);

  const consultationSlug = room?.activeConsultation?.slug ?? null;
  // The call ends with the room, a few minutes after the consultation's
  // end (§4, "Kết thúc"): counted down here, and the room refetched at the
  // closing time, which drops the call.
  const closingIn = useRoomClosing(room?.activeConsultation, () => void load());
  const call = useCall({
    consultationSlug,
    activeCall: room?.activeCall ?? null,
    onChanged: () => {
      void load();
      // The room that opened this window gets no ring about our own
      // call, so this is how it finds out one started or ended.
      announceCallChanged();
    },
  });

  const partyName = room?.otherParty.isDeleted
    ? t("consultation.deletedAccount")
    : (room?.otherParty.name ?? "");
  useDocumentTitle(
    partyName ? `${t("call.windowTitle")} · ${partyName}` : t("call.windowTitle"),
  );

  // Opening this window IS pressing call, or answering one — both are the
  // same request, and the backend works out which (§4). Once only: after
  // that the buttons below are in charge.
  const joinedOnce = useRef(false);
  useEffect(() => {
    if (joinedOnce.current || !room || !consultationSlug) return;
    if (!room.canCall) return;
    joinedOnce.current = true;
    void call.connect(withVideo);
  }, [room, consultationSlug, withVideo, call]);

  // Once we have been in a call, its disappearance means it ended — the
  // other side hung up, or the sweep closed it. The ref is what tells
  // that apart from the moment before we joined, when there is no call
  // either.
  //
  // queueMicrotask, not a direct call: setting state straight from an
  // effect body cascades renders (the same pattern as the other pages).
  const wasInCall = useRef(false);
  useEffect(() => {
    if (call.joined) {
      wasInCall.current = true;
      return;
    }
    if (!wasInCall.current || room?.activeCall || call.busy) return;
    queueMicrotask(() => setOver(true));
  }, [call.joined, call.busy, room]);

  // Closing the window is hanging up. A closing page gets no time to
  // await anything, hence the keepalive request.
  useEffect(() => {
    if (!consultationSlug) return;
    const goodbye = () => {
      callService.endCallOnClose(consultationSlug);
      announceCallChanged();
    };
    window.addEventListener("pagehide", goodbye);
    return () => window.removeEventListener("pagehide", goodbye);
  }, [consultationSlug]);

  const hangUp = async () => {
    await call.hangUp();
    setOver(true);
    // Opened by script, so it may close itself. A window the person
    // navigated to by hand stays, showing the line below.
    window.close();
  };

  if (!hasHydrated) return null;
  if (!token) return <Centered>{t("call.windowNeedsLogin")}</Centered>;
  if (loadFailed) return <Centered>{t("chat.loadFailed")}</Centered>;
  if (!room) {
    return (
      <Centered>
        <Loader2 className="size-6 animate-spin" />
      </Centered>
    );
  }
  if (over) {
    return (
      <Centered>
        {room.blockedReason === "consultation_ended"
          ? t("call.endedRoomClosed")
          : t("call.ended")}
      </Centered>
    );
  }
  if (!room.canCall && !room.activeCall) {
    return (
      <Centered>
        {room.callBlockedReason === "calls_unavailable"
          ? t("call.unavailable")
          : t("call.notInProgress")}
      </Centered>
    );
  }

  const ringing = room.activeCall !== null && room.activeCall.answeredAt === null;
  const status = ringing
    ? room.activeCall!.mine
      ? t("call.calling")
      : interpolate(t("call.incoming"), { name: partyName })
    : call.joined
      ? t("call.inCall")
      : t("call.connecting");

  return (
    <div
      data-testid="call-window"
      className="relative flex h-full flex-col text-white"
    >
      {/* The other person, as big as the window allows. Their picture is
          drawn by the SDK into this element; with no camera on their side
          it stays black and the name below carries the call. Shown whole
          (a phone sends a tall picture), with the same picture blurred
          around it; a double click fills the window instead. */}
      <div className="relative min-h-0 flex-1 overflow-hidden">
        {call.remoteVideo && call.remoteFit === "contain" ? (
          <video
            ref={(element) => call.attachRemoteBackdrop(element)}
            data-testid="call-window-backdrop"
            muted
            autoPlay
            playsInline
            aria-hidden
            className="absolute inset-0 size-full scale-110 object-cover opacity-70 blur-2xl"
          />
        ) : null}
        <div
          ref={(element) => call.attachRemoteVideo(element)}
          onDoubleClick={call.remoteVideo ? call.toggleRemoteFit : undefined}
          title={call.remoteVideo ? t("call.toggleFit") : undefined}
          data-testid="call-window-remote"
          // The SDK paints its player black; the blur shows through.
          className="relative size-full [&_div]:bg-transparent!"
        />
        {!call.remoteVideo ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-4">
            <Avatar className="size-28">
              {room.otherParty.avatarUrl ? (
                <AvatarImage src={room.otherParty.avatarUrl} alt={partyName} />
              ) : null}
              <AvatarFallback className="bg-neutral-800 text-3xl text-white">
                {partyName.charAt(0) || "?"}
              </AvatarFallback>
            </Avatar>
            <p className="text-lg font-medium">{partyName}</p>
            <p
              data-testid="call-window-status"
              className={cn("text-sm text-white/70", ringing && "animate-pulse")}
            >
              {status}
            </p>
            {call.remoteMuted ? (
              <p
                data-testid="call-remote-muted"
                className="flex items-center gap-1.5 text-sm text-white/70"
              >
                <MicOff className="size-4" />
                {interpolate(t("call.remoteMuted"), { name: partyName })}
              </p>
            ) : null}
          </div>
        ) : (
          <p
            data-testid="call-window-status"
            className="absolute top-4 left-4 flex items-center gap-1.5 rounded-full bg-black/50 px-3 py-1 text-sm"
          >
            {partyName} · {status}
            {call.remoteMuted ? (
              <MicOff
                data-testid="call-remote-muted"
                aria-label={interpolate(t("call.remoteMuted"), {
                  name: partyName,
                })}
                className="size-4"
              />
            ) : null}
          </p>
        )}

        {/* Ourselves, in the corner, only while our camera is on. */}
        {call.cameraOn ? (
          <div
            ref={(element) => call.attachLocalVideo(element)}
            data-testid="call-window-self"
            className="absolute right-4 bottom-4 h-32 w-44 overflow-hidden rounded-xl border border-white/20 bg-black shadow-lg"
          />
        ) : null}
      </div>

      {closingIn !== null ? (
        <p
          role="status"
          data-testid="call-room-closing"
          className="bg-amber-500/90 px-4 py-2 text-center text-sm text-black"
        >
          {interpolate(t("call.roomClosingIn"), { time: countdownText(closingIn) })}
        </p>
      ) : null}
      {call.error ? (
        <p
          role="alert"
          data-testid="call-error"
          className="bg-destructive/90 px-4 py-2 text-center text-sm"
        >
          {call.error}
        </p>
      ) : null}

      <div className="flex shrink-0 items-center justify-center gap-3 bg-black/40 py-5">
        <RoundButton
          onClick={() => void call.toggleMute()}
          disabled={!call.joined}
          label={t(call.muted ? "call.unmute" : "call.mute")}
          testId="call-mute"
          active={call.muted}
        >
          {call.muted ? <MicOff /> : <Mic />}
        </RoundButton>
        <RoundButton
          onClick={() => void call.toggleCamera()}
          disabled={!call.joined}
          label={t(call.cameraOn ? "call.cameraOff" : "call.cameraOn")}
          testId="call-camera"
          active={!call.cameraOn}
        >
          {call.cameraOn ? <Video /> : <VideoOff />}
        </RoundButton>
        <RoundButton
          onClick={() => void hangUp()}
          disabled={call.busy === "end"}
          label={ringing && !room.activeCall?.mine ? t("call.decline") : t("call.hangUp")}
          testId="call-hangup"
          destructive
        >
          {call.busy === "end" ? (
            <Loader2 className="animate-spin" />
          ) : (
            <PhoneOff />
          )}
        </RoundButton>
      </div>
    </div>
  );
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div
      data-testid="call-window"
      className="flex h-full items-center justify-center px-6 text-center text-sm text-white/80"
    >
      {children}
    </div>
  );
}

// The round controls a call has, rather than the site's usual buttons:
// this window is not a page of the site.
function RoundButton({
  onClick,
  disabled,
  label,
  testId,
  active = false,
  destructive = false,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  label: string;
  testId: string;
  // Switched off (muted, camera down), which reads as the lit state.
  active?: boolean;
  destructive?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Button
      type="button"
      size="icon"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      data-testid={testId}
      className={cn(
        "size-12 rounded-full [&_svg:not([class*='size-'])]:size-5",
        destructive
          ? "bg-destructive text-white hover:bg-destructive/90"
          : active
            ? "bg-white text-neutral-900 hover:bg-white/90"
            : "bg-white/15 text-white hover:bg-white/25",
      )}
    >
      {children}
    </Button>
  );
}
