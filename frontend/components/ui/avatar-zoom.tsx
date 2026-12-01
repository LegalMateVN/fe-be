"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { XIcon } from "lucide-react";
import type { ReactElement } from "react";

import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

interface AvatarZoomProps {
  // The photo; without one the avatar shows initials and stays as it is.
  src: string | null | undefined;
  // Whose photo, for the dialog's title and the image's alt text.
  name: string;
  // The avatar shown in the page.
  children: ReactElement;
  className?: string;
}

// An avatar that opens its photo large on a dark backdrop, as social apps
// do: a click (or Enter) on the avatar opens it, Esc, the backdrop or the
// close button shuts it. The close button sits on its own dark disc so it
// stays visible over a light photo.
export function AvatarZoom({ src, name, children, className }: AvatarZoomProps) {
  const { t } = useTranslation();
  if (!src) return children;
  const label = `${t("common.viewPhoto")}: ${name}`;
  return (
    <DialogPrimitive.Root>
      <DialogPrimitive.Trigger
        aria-label={label}
        title={label}
        data-testid="avatar-zoom"
        className={cn(
          "shrink-0 cursor-zoom-in rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          className,
        )}
      >
        {children}
      </DialogPrimitive.Trigger>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/85 duration-100 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0" />
        <DialogPrimitive.Popup
          data-testid="avatar-zoom-dialog"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none duration-100 data-open:animate-in data-open:zoom-in-95 data-closed:animate-out data-closed:zoom-out-95"
        >
          <DialogPrimitive.Title className="sr-only">{name}</DialogPrimitive.Title>
          {/* eslint-disable-next-line @next/next/no-img-element -- a signed MinIO URL, not a static asset */}
          <img
            src={src}
            alt={name}
            className="max-h-[85vh] max-w-full rounded-lg object-contain shadow-2xl"
          />
          <DialogPrimitive.Close
            aria-label={t("common.close")}
            className="absolute top-4 right-4 flex size-10 items-center justify-center rounded-full bg-black/60 text-white ring-1 ring-white/40 transition-colors hover:bg-black/80 focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
          >
            <XIcon className="size-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
