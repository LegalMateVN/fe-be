import type { TranslationKey } from "@/lib/i18n/translations";

// What a file is, for the icon square's colour and the line under its
// name. The same convention the AI composer uses (PDF red, Word blue,
// anything else neutral blue), kept in one place so the two chats agree.
const DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const XLSX =
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

interface FileKind {
  accent: string;
  label: TranslationKey;
}

const KINDS: Record<string, FileKind> = {
  "application/pdf": {
    accent: "bg-red-500/10 text-red-600 dark:bg-red-500/15 dark:text-red-400",
    label: "chat.fileKindPdf",
  },
  [DOCX]: {
    accent:
      "bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
    label: "chat.fileKindWord",
  },
  "application/msword": {
    accent:
      "bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
    label: "chat.fileKindWord",
  },
  [XLSX]: {
    accent:
      "bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400",
    label: "chat.fileKindSheet",
  },
  "text/plain": {
    accent:
      "bg-slate-500/10 text-slate-600 dark:bg-slate-400/15 dark:text-slate-300",
    label: "chat.fileKindText",
  },
};

const IMAGE: FileKind = {
  accent:
    "bg-violet-500/10 text-violet-600 dark:bg-violet-500/15 dark:text-violet-400",
  label: "chat.fileKindImage",
};

const DEFAULT: FileKind = {
  accent: "bg-blue-500/10 text-blue-600 dark:bg-blue-500/15 dark:text-blue-400",
  label: "chat.attachmentTypeDocument",
};

export function fileKind(mimeType: string): FileKind {
  if (KINDS[mimeType]) return KINDS[mimeType];
  if (mimeType.startsWith("image/")) return IMAGE;
  return DEFAULT;
}
