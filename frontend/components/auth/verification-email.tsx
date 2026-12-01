"use client";

import { Loader2, MailCheck, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { interpolate } from "@/lib/i18n/translations";
import { loginPathFor, type Role } from "@/lib/portal";
import { cn } from "@/lib/utils";
import { resendVerification } from "@/services/auth.service";

// Same as the backend's per-email limit on POST /auth/resend-verification.
const RESEND_COOLDOWN_SECONDS = 60;

// Asks Keycloak (through the backend) for the confirmation email again. The
// answer is the same whether or not the email is waiting, so it is shown as
// it comes; a second press inside the minute gets the backend's 429 message.
export function ResendVerificationButton({
  email,
  // Seconds to wait before the first press — the sign-up screen starts at
  // a full minute because the first email has only just gone out.
  initialCooldown = 0,
  className,
}: {
  email: string;
  initialCooldown?: number;
  className?: string;
}) {
  const { t } = useTranslation();
  const [secondsLeft, setSecondsLeft] = useState(initialCooldown);
  const [isSending, setIsSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(
    null,
  );

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const handleResend = async () => {
    setIsSending(true);
    setResult(null);
    try {
      setResult({ ok: true, text: await resendVerification(email) });
      setSecondsLeft(RESEND_COOLDOWN_SECONDS);
    } catch (err: unknown) {
      setResult({
        ok: false,
        text: getApiErrorMessage(err) || t("common.connectionError"),
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className={className}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={handleResend}
        disabled={isSending || secondsLeft > 0}
      >
        {isSending ? (
          <Loader2 className="mr-1.5 size-4 animate-spin" />
        ) : (
          <RotateCw className="mr-1.5 size-4" />
        )}
        {secondsLeft > 0
          ? interpolate(t("verifyEmail.resendIn"), { seconds: secondsLeft })
          : t("verifyEmail.resend")}
      </Button>
      {result && (
        <p
          role="status"
          className={`mt-2 text-xs ${result.ok ? "text-muted-foreground" : "text-destructive"}`}
        >
          {result.text}
        </p>
      )}
    </div>
  );
}

// What the sign-up page shows once the account exists: it can't sign in
// until the link in the email is opened.
export function VerificationEmailSent({
  email,
  portal,
}: {
  email: string;
  portal: Role;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-5 text-center" data-testid="verification-email-sent">
      <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-primary/10 text-primary">
        <MailCheck className="size-7" />
      </div>
      <div className="space-y-2">
        <h2 className="text-lg font-semibold text-foreground">
          {t("verifyEmail.sentTitle")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {interpolate(t("verifyEmail.sentBody"), { email })}
        </p>
        <p className="text-xs text-muted-foreground">
          {t("verifyEmail.sentHint")}
        </p>
      </div>
      <ResendVerificationButton
        email={email}
        initialCooldown={RESEND_COOLDOWN_SECONDS}
      />
      <Link
        href={loginPathFor(portal)}
        className={cn(buttonVariants(), "h-11 w-full rounded-lg")}
      >
        {t("verifyEmail.goToLogin")}
      </Link>
    </div>
  );
}
