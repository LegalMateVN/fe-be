"use client";

import { FileText } from "lucide-react";

import { formatFileSize } from "@/lib/lawyer";
import type { ChatAttachment } from "@/types/conversation";

// One file inside a bubble (phase2-data-model.md §3.2). An image is worth
// showing as itself; anything else (a PDF, which is the other type the
// backend accepts) reads better as a named card.
//
// Both open in a new tab rather than in a viewer of our own: the URL is a
// short-lived link on the backend, so the browser's own PDF and image
// viewers are enough and nothing needs downloading first.
export function ChatAttachmentView({
  attachment,
  mine,
}: {
  attachment: ChatAttachment;
  mine: boolean;
}) {
  const isImage = attachment.mimeType.startsWith("image/");

  if (isImage) {
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noopener noreferrer"
        data-testid="chat-attachment"
        title={attachment.fileName}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- a signed,
            short-lived backend URL; next/image would need it allowlisted
            as a remote pattern and would proxy it through the optimizer. */}
        <img
          src={attachment.url}
          alt={attachment.fileName}
          className="max-h-60 w-auto max-w-full rounded-lg object-contain"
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
      className={
        mine
          ? "flex items-center gap-2 rounded-lg bg-primary-foreground/15 px-2.5 py-2 hover:bg-primary-foreground/25"
          : "flex items-center gap-2 rounded-lg bg-background/70 px-2.5 py-2 hover:bg-background"
      }
    >
      <FileText className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-medium">
          {attachment.fileName}
        </span>
        <span className="block text-xs opacity-70">
          {formatFileSize(attachment.size)}
        </span>
      </span>
    </a>
  );
}
