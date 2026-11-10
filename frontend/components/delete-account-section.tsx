"use client";

import { AlertCircle, Loader2, LockKeyhole, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useDeletionGraceDays } from "@/hooks/use-deletion-grace-days";
import { useTranslation } from "@/hooks/use-translation";
import { DELETION_REASON_LABEL, DELETION_REASONS } from "@/lib/account-deletion";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import { signOut } from "@/lib/auth-session";
import { loginPathFor } from "@/lib/portal";
import { cn } from "@/lib/utils";
import * as userService from "@/services/user.service";
import { useAuthStore } from "@/store/auth-store";
import type { DeletionReason } from "@/types/user";

const NOTE_MAX_LENGTH = 500;

// Self-deletion (a soft delete — see UserService.softDelete on the backend).
// The profile page leaves it out for the admin account, which can't be
// deleted.
export function DeleteAccountSection() {
  const router = useRouter();
  const { t } = useTranslation();
  const role = useAuthStore((state) => state.user?.role ?? "user");
  const graceDays = useDeletionGraceDays();

  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState<DeletionReason | null>(null);
  const [note, setNote] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleOpenChange = (open: boolean) => {
    if (isDeleting) return;
    setIsOpen(open);
    setPassword("");
    setReason(null);
    setNote("");
    setError(null);
  };

  const pickReason = (next: DeletionReason) => {
    setReason(next);
    setError(null);
  };

  const handleConfirm = async () => {
    if (!reason) {
      setError(t("profile.deleteAccountReasonRequired"));
      return;
    }
    if (reason === "other" && !note.trim()) {
      setError(t("profile.deleteAccountNoteRequired"));
      return;
    }
    if (!password) {
      setError(t("validation.passwordRequired"));
      return;
    }
    setIsDeleting(true);
    setError(null);
    try {
      await userService.deleteCurrentUser({
        password,
        reason,
        note: reason === "other" ? note.trim() : undefined,
      });
      // The account is gone; this ends the Keycloak session of this device
      // too (the others can't refresh a deleted account anyway).
      await signOut();
      router.replace(loginPathFor(role));
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("profile.deleteAccountError"));
      setIsDeleting(false);
    }
  };

  return (
    <section
      className="rounded-lg border border-destructive/30 bg-card p-5 shadow-sm"
      data-testid="delete-account-section"
    >
      <h2 className="text-lg font-semibold text-destructive">
        {t("profile.deleteAccountTitle")}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {interpolate(t("profile.deleteAccountDesc"), { days: graceDays ?? "…" })}
      </p>
      <div className="mt-4 flex justify-end">
        <Button
          variant="outline"
          onClick={() => handleOpenChange(true)}
          className="h-10 w-full border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive sm:w-auto"
        >
          <Trash2 className="size-4" />
          {t("profile.deleteAccountButton")}
        </Button>
      </div>

      <AlertDialog open={isOpen} onOpenChange={handleOpenChange}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("profile.deleteAccountDialogTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("profile.deleteAccountDialogDesc")}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleConfirm();
            }}
            noValidate
            className="space-y-4"
          >
            <div>
              <span className="mb-1.5 block text-sm font-medium">
                {t("profile.deleteAccountReasonLabel")}
              </span>
              <div className="grid gap-1.5" role="radiogroup">
                {DELETION_REASONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={reason === option}
                    onClick={() => pickReason(option)}
                    disabled={isDeleting}
                    className={cn(
                      "rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                      reason === option
                        ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
                        : "border-border hover:border-primary/40 hover:bg-accent/40",
                    )}
                  >
                    {t(DELETION_REASON_LABEL[option])}
                  </button>
                ))}
              </div>
              {reason === "other" && (
                <Textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={NOTE_MAX_LENGTH}
                  placeholder={t("profile.deleteAccountNotePlaceholder")}
                  aria-label={t("deletionReason.other")}
                  className="mt-2"
                  autoFocus
                />
              )}
            </div>
            <div>
              <label htmlFor="delete-account-password" className="mb-1.5 block text-sm font-medium">
                {t("profile.deleteAccountPasswordLabel")}
              </label>
              <div className="relative">
                <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="delete-account-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pl-10"
                  aria-invalid={Boolean(error)}
                />
              </div>
            </div>
            {error && (
              <p className="flex items-center gap-1.5 text-sm text-destructive">
                <AlertCircle className="size-4 shrink-0" />
                {error}
              </p>
            )}
          </form>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting}>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirm}
              disabled={isDeleting}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {isDeleting && <Loader2 className="mr-2 size-4 animate-spin" />}
              {t("profile.deleteAccountButton")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
