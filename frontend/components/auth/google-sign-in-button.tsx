"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { TermsLink } from "@/components/auth/register-form";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { startGoogleSignIn } from "@/lib/google-sign-in";
import { legalHref } from "@/lib/legal";
import { getGoogleSignInConfig } from "@/services/auth.service";
import type { GoogleSignInConfig } from "@/types/auth";

// "Continue with Google" under the client sign-in and sign-up forms
// (keycloak-auth.md, "Đăng nhập bằng Google"). Not shown at all until
// Google is set up on the Keycloak side. `next` is where to land after
// signing in, like ?next= on the sign-in page. A first sign-in makes the
// account straight away, so the line under the button says that going on
// means agreeing to the terms (the backend records it).
export function GoogleSignInButton({ next = "/" }: { next?: string }) {
  const { t, locale } = useTranslation();
  const [config, setConfig] = useState<GoogleSignInConfig | null>(null);
  const [isLeaving, setIsLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getGoogleSignInConfig()
      .then((loaded) => {
        if (!cancelled) setConfig(loaded);
      })
      // No answer: no button, the email form still works.
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!config?.enabled) return null;

  const handleClick = async () => {
    setError(null);
    setIsLeaving(true);
    try {
      await startGoogleSignIn(config, next, locale);
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("google.startError"));
      setIsLeaving(false);
    }
  };

  return (
    <div className="mt-6" data-testid="google-sign-in">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span className="h-px flex-1 bg-border" />
        {t("google.or")}
        <span className="h-px flex-1 bg-border" />
      </div>
      <button
        type="button"
        onClick={handleClick}
        disabled={isLeaving}
        className="mt-4 flex h-11 w-full items-center justify-center gap-3 rounded-lg border border-border bg-background text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-60"
      >
        {isLeaving ? (
          <Loader2 className="size-5 animate-spin" />
        ) : (
          <GoogleLogo />
        )}
        {t("google.continue")}
      </button>
      <p className="mt-2 text-center text-xs leading-relaxed text-muted-foreground">
        {t("google.termsPrefix")}{" "}
        <TermsLink href={legalHref("terms-of-use")}>{t("legal.termsOfUse")}</TermsLink>{" "}
        {t("legal.and")}{" "}
        <TermsLink href={legalHref("privacy-policy")}>{t("legal.privacyPolicy")}</TermsLink>.
      </p>
      {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
    </div>
  );
}

// Google's "G", in its own colours (Google's sign-in branding guidelines).
function GoogleLogo() {
  return (
    <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
