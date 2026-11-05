"use client";

import { FileText, Image as ImageIcon } from "lucide-react";

import { fileKind } from "@/lib/file-kind";
import { useTranslation } from "@/hooks/use-translation";
import { formatFileSize } from "@/lib/lawyer";
import { cn } from "@/lib/utils";
import type { ChatAttachment } from "@/types/conversation";

// One file of a message (phase2-data-model.md §3.2), standing on its own
// rather than inside the coloured bubble — the same shape the AI chat
// uses: a picture is shown as itself, anything else is a named card with
// a coloured icon saying what it is.
//
// Both open in a new tab rather than in a viewer of our own: the URL is a
// short-lived link on the backend, so the browser's own PDF and image
// viewers are enough and nothing needs downloading first.
export function ChatAttachmentView({
  attachment,
  className,
}: {
  attachment: ChatAttachment;
  className?: string;
}) {
  const { t } = useTranslation();
  const kind = fileKind(attachment.mimeType);
  const isImage = attachment.mimeType.startsWith("image/");

  if (isImage) {
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="chat-attachment"
        title={attachment.fileName}
        className={cn("block w-fit", className)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed,
            short-lived backend URL; next/image would need it allowlisted
            as a remote pattern and would proxy it through the optimizer. */}
        <img
          src={attachment.url}
          alt={attachment.fileName}
          className="max-h-72 w-auto max-w-full rounded-xl border object-contain"
        />
      </a>
    );
  }

  return (
    <a
      href={attachment.url}
      target="_blank"
      rel="noopener noreferrer"
      data-testid="chat-attachment"
      title={attachment.fileName}
      className={cn(
        "flex w-60 items-center gap-3 rounded-xl border bg-card px-3 py-2.5 shadow-sm transition-colors hover:bg-accent",
        className,
      )}
    >
      <span
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-lg",
          kind.accent,
        )}
      >
        {isImage ? (
          <ImageIcon className="size-5" />
        ) : (
          <FileText className="size-5" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium text-foreground">
          {attachment.fileName}
        </span>
        <span className="block truncate text-xs text-muted-foreground">
          {t(kind.label)} · {formatFileSize(attachment.size)}
        </span>
      </span>
    </a>
  );
}
