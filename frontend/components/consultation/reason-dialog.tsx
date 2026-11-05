"use client";

import { AlertCircle, Loader2 } from "lucide-react";
import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";

// Same limit as the backend's reason DTOs.
const MAX_REASON_LENGTH = 500;

// Confirms cancelling or rejecting, with a reason for the other side —
// required when `required` (a lawyer cancelling an accepted booking).
// Mount it only while open, so every opening starts empty.
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  required = false,
  reasonLabel,
  confirmDisabled = false,
  children,
  onConfirm,
  onClose,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  required?: boolean;
  // Who will read the reason, when it isn't just the other side.
  reasonLabel?: string;
  confirmDisabled?: boolean;
  // Shown above the reason, e.g. what the action will affect.
  children?: ReactNode;
  onConfirm: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [reason, setReason] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleConfirm = async () => {
    if (required && !reason.trim()) {
      setError(t("consultation.reasonRequired"));
      return;
    }
    setError(null);
    setIsSaving(true);
    try {
      await onConfirm(reason.trim());
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("consultation.actionError"));
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !isSaving && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {children}
        <div className="space-y-2">
          <Label htmlFor="consultation-reason">
            {reasonLabel ??
              t(required ? "consultation.reasonLabel" : "consultation.reasonLabelOptional")}
          </Label>
          <Textarea
            id="consultation-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            maxLength={MAX_REASON_LENGTH}
            className="min-h-24 text-sm"
          />
        </div>
        {error && (
          <p role="alert" className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2.5 text-sm text-destructive">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onClose}>
            {t("consultation.back")}
          </Button>
          <Button
            variant="destructive"
            disabled={isSaving || confirmDisabled}
            onClick={handleConfirm}
          >
            {isSaving && <Loader2 className="animate-spin" />}
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
