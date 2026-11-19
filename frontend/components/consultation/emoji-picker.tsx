"use client";

import { Smile } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

// A small built-in grid rather than a picker package: the chat needs the
// common faces and gestures, not a searchable catalogue of thousands, and
// it keeps the bundle and its supply chain as they are. The mobile app
// carries the same list (widgets/messenger/emoji_grid.dart).
export const EMOJI_GROUPS: { key: string; emojis: string[] }[] = [
  {
    key: "faces",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣", "😊", "🙂",
      "😉", "😍", "🥰", "😘", "😋", "😎", "🤔", "🤨", "😐", "😶",
      "🙄", "😏", "😌", "😔", "😢", "😭", "😤", "😠", "😡", "😱",
      "😨", "😰", "😥", "😓", "🤗", "🤭", "🤫", "😴", "🥺", "😮",
    ],
  },
  {
    key: "gestures",
    emojis: [
      "👍", "👎", "👌", "✌️", "🤞", "👏", "🙌", "🙏", "🤝", "💪",
      "👋", "✋", "☝️", "👉", "👈", "👆", "👇", "✍️", "🫡", "🤷",
    ],
  },
  {
    key: "symbols",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "💯", "✅", "❌", "⚠️",
      "❓", "❗", "⭐", "🔥", "🎉", "📌", "📎", "📄", "📅", "⏰",
      "⚖️", "🏛️", "💼", "📝", "🔒", "💡", "📞", "✉️", "🏠", "💰",
    ],
  },
];

// The composer's emoji button: a panel above it, closed by picking, by a
// click outside or by Escape. Picking inserts at the caret (onPick).
export function EmojiPicker({
  onPick,
  disabled = false,
}: {
  onPick: (emoji: string) => void;
  disabled?: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => {
      if (!boxRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={boxRef} className="relative">
      <Button
        type="button"
        size="icon"
        variant="ghost"
        onClick={() => setOpen((current) => !current)}
        disabled={disabled}
        aria-label={t("chat.emoji")}
        title={t("chat.emoji")}
        aria-expanded={open}
        data-testid="chat-emoji"
      >
        <Smile className="size-4" />
      </Button>
      {open ? (
        <div
          role="dialog"
          aria-label={t("chat.emoji")}
          data-testid="chat-emoji-panel"
          className="absolute bottom-full left-0 z-30 mb-2 max-h-64 w-72 overflow-y-auto rounded-xl border bg-popover p-2 shadow-lg"
        >
          {EMOJI_GROUPS.map((group) => (
            <div key={group.key} className="grid grid-cols-8 gap-0.5 pb-1">
              {group.emojis.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => onPick(emoji)}
                  className={cn(
                    "flex size-8 items-center justify-center rounded-md text-xl transition-colors hover:bg-accent",
                  )}
                  data-testid="chat-emoji-option"
                >
                  {emoji}
                </button>
              ))}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
