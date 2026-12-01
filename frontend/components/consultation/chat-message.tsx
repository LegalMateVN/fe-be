"use client";

import {
  Copy,
  CornerUpLeft,
  MoreHorizontal,
  Pause,
  Play,
  SmilePlus,
  Undo2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { ChatAttachmentView } from "@/components/consultation/chat-attachment";
import { WaveformBars } from "@/components/consultation/waveform-bars";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useTranslation } from "@/hooks/use-translation";
import { formatClipDuration } from "@/hooks/use-voice-recorder";
import { cn } from "@/lib/utils";
import { placeholderWaveform } from "@/lib/waveform";
import {
  MESSAGE_REACTIONS,
  type ChatAttachment,
  type ChatMessage,
  type ChatReaction,
} from "@/types/conversation";

// Mirrors RECALL_WINDOW_HOURS on the backend: past it the menu stops
// offering to unsend (the backend would refuse anyway).
export const RECALL_WINDOW_MS = 24 * 3_600_000;

// Anything that looks like a link in a message is one: people paste
// case files and forms at each other all day, and copying the text out
// to the address bar is a silly thing to ask.
const LINK_PATTERN = /(https?:\/\/[^\s]+)/g;
// A separate, non-global test: calling .test() on the splitter itself
// would carry lastIndex between calls and flag every other piece.
const IS_LINK = /^https?:\/\//;

function Linkified({ text, className }: { text: string; className: string }) {
  return (
    <>
      {text.split(LINK_PATTERN).map((part, index) =>
        IS_LINK.test(part) ? (
          <a
            key={index}
            href={part}
            target="_blank"
            rel="noopener noreferrer"
            className={className}
          >
            {part}
          </a>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

// What to print beside a file. New file messages carry only what the
// person typed, so this is usually just the content; messages stored
// before that kept a generated line instead ("2 tệp đính kèm", or the
// file's own name), which now reads as noise beside the files themselves.
const GENERATED_FILE_CAPTION = /^\d+ (tệp đính kèm|files)$/;

export function captionOf(message: ChatMessage): string {
  const files = message.attachments ?? [];
  if (files.length === 0) return message.content;
  if (files.length === 1 && message.content === files[0].fileName) return "";
  return GENERATED_FILE_CAPTION.test(message.content) ? "" : message.content;
}

const isAudio = (attachment: ChatAttachment) =>
  attachment.mimeType.startsWith("audio/");

// A voice message: play/pause, its waveform filling in as it plays, and
// its length — read from
// the message, since a MediaRecorder WebM carries no duration header and
// the player would say "Infinity" until it has played through.
export function VoiceClip({
  attachment,
  mine,
}: {
  attachment: ChatAttachment;
  mine: boolean;
}) {
  const { t } = useTranslation();
  const audioRef = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const total = attachment.durationMs ?? 0;

  useEffect(() => {
    const audio = audioRef.current;
    return () => audio?.pause();
  }, []);

  const toggle = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) void audio.play().catch(() => setPlaying(false));
    else audio.pause();
  };
  const progress = total > 0 ? Math.min(1, position / total) : 0;

  return (
    <div
      data-testid="chat-voice"
      className={cn(
        "flex w-64 items-center gap-2 rounded-2xl px-3 py-2",
        mine ? "bg-primary text-primary-foreground" : "bg-muted",
      )}
    >
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? t("chat.voicePause") : t("chat.voicePlay")}
        data-testid="chat-voice-play"
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full",
          mine ? "bg-primary-foreground/20" : "bg-background",
        )}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4" />}
      </button>
      <WaveformBars
        levels={
          attachment.waveform ??
          placeholderWaveform(attachment.size * 31 + (attachment.durationMs ?? 0))
        }
        bars={28}
        progress={progress}
        className="min-w-0 flex-1"
        testId="chat-voice-waveform"
      />
      <span className="shrink-0 text-xs tabular-nums" data-testid="chat-voice-duration">
        {formatClipDuration(playing || position > 0 ? position : total)}
      </span>
      {/* preload="none": a thread full of clips should not fetch them all
          before anyone presses play. */}
      <audio
        ref={audioRef}
        src={attachment.url}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPosition(0);
        }}
        onTimeUpdate={(event) =>
          setPosition(event.currentTarget.currentTime * 1000)
        }
        className="hidden"
      />
    </div>
  );
}

// The reactions under a bubble, one chip per emoji with how many chose it;
// pressing my own takes it off.
function ReactionChips({
  reactions,
  mine,
  onToggle,
}: {
  reactions: ChatReaction[];
  mine: boolean;
  // Undefined in a closed room: the chips only show.
  onToggle?: (emoji: string, isMine: boolean) => void;
}) {
  const { t } = useTranslation();
  const groups = new Map<string, { count: number; mine: boolean }>();
  for (const reaction of reactions) {
    const group = groups.get(reaction.emoji) ?? { count: 0, mine: false };
    group.count += 1;
    group.mine ||= reaction.mine;
    groups.set(reaction.emoji, group);
  }
  if (groups.size === 0) return null;
  return (
    <span
      data-testid="chat-reactions"
      className={cn("-mt-2 flex gap-1", mine ? "justify-end pr-2" : "pl-2")}
    >
      {[...groups].map(([emoji, group]) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onToggle?.(emoji, group.mine)}
          disabled={!onToggle}
          title={
            !onToggle
              ? undefined
              : group.mine
                ? t("chat.removeReaction")
                : t("chat.react")
          }
          data-testid="chat-reaction-chip"
          data-mine={group.mine ? "true" : undefined}
          className={cn(
            "flex items-center gap-0.5 rounded-full border bg-background px-1.5 text-sm shadow-sm",
            group.mine && "border-primary/50",
          )}
        >
          {emoji}
          {group.count > 1 ? (
            <span className="text-xs text-muted-foreground">{group.count}</span>
          ) : null}
        </button>
      ))}
    </span>
  );
}

// One message of the room: the quote it answers, its files or voice clip,
// its text, its reactions, and — on hover, focus or a tap — what can be
// done with it.
export function ChatMessageRow({
  message,
  partyName,
  canReply,
  canAct,
  highlighted,
  status,
  onReply,
  onReact,
  onRecall,
  onJump,
}: {
  message: ChatMessage;
  partyName: string;
  // Replying writes a message, so only while the composer is open.
  canReply: boolean;
  // A closed room is read-only: no reacting or unsending, only copying.
  canAct: boolean;
  // Briefly marked after a quote was pressed and the thread scrolled here.
  highlighted: boolean;
  // Under my newest message only: whether the other side has read it.
  status: "seen" | "sent" | null;
  onReply: () => void;
  onReact: (emoji: string | null) => void;
  onRecall: () => void;
  onJump: (messageId: string) => void;
}) {
  const { t } = useTranslation();
  const [picking, setPicking] = useState(false);
  const [copied, setCopied] = useState(false);
  // Read once: the menu need not close itself the second the window ends.
  const [now] = useState(() => Date.now());
  const recalled = message.recalled === true;
  const caption = recalled ? "" : captionOf(message);
  const reactions = message.reactions ?? [];
  const myReaction = reactions.find((reaction) => reaction.mine)?.emoji ?? null;
  const recallable =
    canAct &&
    message.mine &&
    !recalled &&
    now - new Date(message.createdAt).getTime() < RECALL_WINDOW_MS;
  const files = recalled ? [] : (message.attachments ?? []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard refused (insecure context); nothing to undo.
    }
  };

  const quote = message.replyTo;
  const quoteText = quote
    ? quote.recalled
      ? t("chat.recalled")
      : quote.excerpt ||
        (quote.type === "voice" ? t("chat.quoteVoice") : t("chat.quoteAttachment"))
    : "";

  return (
    <div
      id={`chat-message-${message.id}`}
      data-testid="chat-message"
      data-message-id={message.id}
      data-recalled={recalled ? "true" : undefined}
      className={cn(
        "group relative flex max-w-[85%] flex-col gap-1.5 rounded-2xl transition-colors",
        message.mine ? "self-end items-end" : "self-start items-start",
        highlighted && "bg-primary/10 ring-4 ring-primary/10",
      )}
      onMouseLeave={() => setPicking(false)}
    >
      {quote ? (
        <button
          type="button"
          onClick={() => onJump(quote.messageId)}
          data-testid="chat-quote"
          className={cn(
            "max-w-full -mb-1 rounded-xl border-l-4 bg-muted/60 px-3 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted",
            message.mine ? "border-primary/60" : "border-muted-foreground/40",
          )}
        >
          <span className="flex items-center gap-1 font-medium">
            <CornerUpLeft className="size-3" />
            {quote.mine ? t("chat.quoteYou") : partyName}
          </span>
          <span className={cn("line-clamp-2 break-words", quote.recalled && "italic")}>
            {quoteText}
          </span>
        </button>
      ) : null}

      {recalled ? (
        <p
          data-testid="chat-recalled"
          className="w-fit rounded-2xl border border-dashed px-3.5 py-2 text-sm italic text-muted-foreground"
        >
          {t("chat.recalled")}
        </p>
      ) : null}

      {/* Pictures and files stand on their own, the way the AI chat shows
          them: a coloured bubble around a picture only gets in the way. */}
      {files.map((attachment) =>
        isAudio(attachment) ? (
          <VoiceClip key={attachment.url} attachment={attachment} mine={message.mine} />
        ) : (
          <ChatAttachmentView key={attachment.url} attachment={attachment} />
        ),
      )}
      {caption ? (
        <p
          className={cn(
            "w-fit rounded-2xl px-3.5 py-2 text-sm whitespace-pre-wrap break-words",
            message.mine ? "bg-primary text-primary-foreground" : "bg-muted",
          )}
        >
          <Linkified
            text={caption}
            className={
              message.mine
                ? "underline decoration-primary-foreground/50 underline-offset-2 hover:decoration-primary-foreground"
                : "text-primary underline underline-offset-2"
            }
          />
        </p>
      ) : null}

      <ReactionChips
        reactions={recalled ? [] : reactions}
        mine={message.mine}
        onToggle={
          canAct ? (emoji, isMine) => onReact(isMine ? null : emoji) : undefined
        }
      />

      <span className="flex items-center gap-1 px-1 text-[11px] text-muted-foreground">
        {new Date(message.createdAt).toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        })}
        {status ? (
          <span data-testid="chat-read-status">
            · {status === "seen" ? t("chat.seen") : t("chat.sent")}
          </span>
        ) : null}
      </span>

      {!recalled && (canAct || caption) ? (
        <div
          data-testid="chat-message-actions"
          className={cn(
            "absolute top-0 z-10 flex items-center gap-0.5 rounded-full border bg-background p-0.5 opacity-0 shadow-sm transition-opacity group-hover:opacity-100 focus-within:opacity-100 max-md:group-active:opacity-100",
            message.mine ? "right-full mr-1" : "left-full ml-1",
            picking && "opacity-100",
          )}
        >
          {picking ? (
            MESSAGE_REACTIONS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  setPicking(false);
                  onReact(myReaction === emoji ? null : emoji);
                }}
                data-testid="chat-reaction-option"
                className={cn(
                  "flex size-7 items-center justify-center rounded-full text-base hover:bg-accent",
                  myReaction === emoji && "bg-primary/10",
                )}
              >
                {emoji}
              </button>
            ))
          ) : (
            <>
              {canAct ? (
                <ActionButton
                  label={t("chat.react")}
                  testId="chat-action-react"
                  onClick={() => setPicking(true)}
                >
                  <SmilePlus className="size-3.5" />
                </ActionButton>
              ) : null}
              {canReply ? (
                <ActionButton
                  label={t("chat.reply")}
                  testId="chat-action-reply"
                  onClick={onReply}
                >
                  <CornerUpLeft className="size-3.5" />
                </ActionButton>
              ) : null}
              {caption || recallable ? (
                <DropdownMenu>
                  <DropdownMenuTrigger
                    render={
                      <button
                        type="button"
                        aria-label={t("chat.more")}
                        title={t("chat.more")}
                        data-testid="chat-action-more"
                        className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                      />
                    }
                  >
                    <MoreHorizontal className="size-3.5" />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align={message.mine ? "end" : "start"}>
                    {caption ? (
                      <DropdownMenuItem onClick={() => void copy()} data-testid="chat-action-copy">
                        <Copy />
                        {copied ? t("chat.copied") : t("chat.copy")}
                      </DropdownMenuItem>
                    ) : null}
                    {recallable ? (
                      <DropdownMenuItem
                        variant="destructive"
                        onClick={onRecall}
                        data-testid="chat-action-recall"
                      >
                        <Undo2 />
                        {t("chat.recall")}
                      </DropdownMenuItem>
                    ) : null}
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : null}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

function ActionButton({
  label,
  testId,
  onClick,
  children,
}: {
  label: string;
  testId: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      data-testid={testId}
      className="flex size-7 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
    >
      {children}
    </button>
  );
}

// The line between two days in the thread.
export function DateSeparator({ date, locale }: { date: Date; locale: string }) {
  const { t } = useTranslation();
  const today = new Date();
  const yesterday = new Date(today.getTime() - 86_400_000);
  const same = (a: Date, b: Date) => a.toDateString() === b.toDateString();
  const label = same(date, today)
    ? t("chat.today")
    : same(date, yesterday)
      ? t("chat.yesterday")
      : date.toLocaleDateString(locale === "vi" ? "vi-VN" : "en-US", {
          weekday: "short",
          day: "numeric",
          month: "numeric",
          year: date.getFullYear() === today.getFullYear() ? undefined : "numeric",
        });
  return (
    <div
      data-testid="chat-date-separator"
      className="my-1 flex items-center gap-3 text-[11px] text-muted-foreground"
    >
      <span className="h-px flex-1 bg-border" />
      {label}
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

