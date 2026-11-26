"use client";

import { PhoneIncoming, PhoneMissed, PhoneOff, PhoneOutgoing } from "lucide-react";

import { useTranslation } from "@/hooks/use-translation";
import { interpolate } from "@/lib/i18n/translations";
import { cn } from "@/lib/utils";
import type { ChatCall, ChatMessage } from "@/types/conversation";

type Translate = ReturnType<typeof useTranslation>["t"];

// "12 phút 30 giây", "45 giây": how long a call lasted.
export function callDurationText(t: Translate, seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return interpolate(t("call.durationSeconds"), { seconds: rest });
  if (rest === 0) return interpolate(t("call.durationMinutes"), { minutes });
  return interpolate(t("call.durationMinutesSeconds"), { minutes, seconds: rest });
}

// A call as the person reading the thread sees it: who called decides the
// words, so the same missed call is "Missed call" to one side and "No
// answer" to the other.
function callLine(t: Translate, call: ChatCall, mine: boolean) {
  switch (call.outcome) {
    case "answered":
      return {
        title: t(mine ? "call.lineOutgoing" : "call.lineIncoming"),
        detail: callDurationText(t, call.durationSeconds),
        Icon: mine ? PhoneOutgoing : PhoneIncoming,
        missed: false,
      };
    case "declined":
      return {
        title: t(mine ? "call.lineDeclined" : "call.lineDeclinedByYou"),
        detail: null,
        Icon: PhoneOff,
        missed: false,
      };
    case "missed":
      return {
        title: t(mine ? "call.lineNoAnswer" : "call.lineMissed"),
        detail: null,
        Icon: mine ? PhoneOutgoing : PhoneMissed,
        // Only the one who missed it is told in red.
        missed: !mine,
      };
  }
}

// A call between the messages, the way messaging apps list one (§4,
// "Cuộc gọi trong luồng tin"): on the caller's side, an icon, what
// happened and how long it lasted. It is a record of the call, so it has
// no reply, reaction or unsend.
export function ChatCallLine({ message }: { message: ChatMessage }) {
  const { t } = useTranslation();
  const call = message.call;
  if (!call) return null;
  const { title, detail, Icon, missed } = callLine(t, call, message.mine);
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  return (
    <div
      id={`chat-message-${message.id}`}
      data-testid="chat-call"
      data-message-id={message.id}
      data-outcome={call.outcome}
      className={cn(
        "flex max-w-[85%] items-center gap-3 rounded-2xl border bg-background px-3.5 py-2.5",
        message.mine ? "self-end" : "self-start",
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-full",
          missed
            ? "bg-destructive/10 text-destructive"
            : "bg-muted text-muted-foreground",
        )}
      >
        <Icon className="size-4" />
      </span>
      <span className="flex flex-col">
        <span
          data-testid="chat-call-title"
          className={cn("text-sm font-medium", missed && "text-destructive")}
        >
          {title}
        </span>
        <span className="text-xs text-muted-foreground">
          {detail ? `${detail} · ${time}` : time}
        </span>
      </span>
    </div>
  );
}
