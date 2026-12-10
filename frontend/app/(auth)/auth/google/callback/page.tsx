"use client";

import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";

import { AuthShell } from "@/components/auth/auth-shell";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { startSession } from "@/lib/auth-session";
import { googleRedirectUri, takeGoogleSignIn } from "@/lib/google-sign-in";
import { translate, type TranslationKey } from "@/lib/i18n/translations";
import { loginPathFor, safeNextPath, type Role } from "@/lib/portal";
import { googleSignIn } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth-store";
import { useChatStore } from "@/store/chat-store";
import { useLocaleStore } from "@/store/locale-store";
import type { LoginResult } from "@/types/auth";

export default function GoogleCallbackPage() {
  return (
    <Suspense fallback={null}>
      <GoogleCallback />
    </Suspense>
  );
}

type Failure = { message: string; accountRole?: Role };

type Outcome =
  | { home: true }
  | { failure: Failure }
  | { result: LoginResult; next: string };

// What the query string Keycloak sent back comes to.
async function settle(params: URLSearchParams): Promise<Outcome> {
  const lang = useLocaleStore.getState().locale;
  const error = params.get("error");
  if (error) {
    // The sign-in ended in another tab (the one the email link opened) and
    // this one was turned away: nothing to do if that worked.
    if (useAuthStore.getState().user) return { home: true };
    return {
      failure: {
        message: translate(
          lang,
          error === "access_denied" ? "google.cancelled" : "google.expired",
        ),
      },
    };
  }

  const pending = takeGoogleSignIn(params.get("state"));
  const code = params.get("code");
  if (!pending || !code) {
    return { failure: { message: translate(lang, "google.invalidState") } };
  }

  try {
    const result = await googleSignIn({
      code,
      codeVerifier: pending.verifier,
      redirectUri: googleRedirectUri(),
    });
    return { result, next: pending.next };
  } catch (err: unknown) {
    const data = (
      err as { response?: { data?: { data?: { accountRole?: Role } } } }
    )?.response?.data?.data;
    return {
      failure: {
        message:
          getApiErrorMessage(err) || translate(lang, "common.connectionError"),
        accountRole: data?.accountRole,
      },
    };
  }
}

const GO_TO_PORTAL: Record<Role, TranslationKey> = {
  user: "login.goToUserPortal",
  lawyer: "login.goToLawyerPortal",
  admin: "login.goToAdminPortal",
  accountant: "login.goToAdminPortal",
};

// Where Keycloak sends the browser back after Google (keycloak-auth.md,
// "Đăng nhập bằng Google"): ?code=&state= on success, ?error= otherwise.
// Signs in; a first sign-in with Google makes the account on the way.
function GoogleCallback() {
  const router = useRouter();
  const params = useSearchParams();
  const { t } = useTranslation();
  useDocumentTitle(`${t("google.title")} · LegalMateVN`);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);

  const [failure, setFailure] = useState<Failure | null>(null);
  // The code works once: a second run (React's dev double effect) must not
  // spend it again.
  const started = useRef(false);

  const finish = (result: LoginResult, destination: string) => {
    startSession(result.access_token, result.user);
    // Like the sign-in page: the assistant opens on a new conversation.
    useChatStore.getState().createNewSession();
    router.replace(safeNextPath(destination));
  };

  useEffect(() => {
    if (!hasHydrated || started.current) return;
    started.current = true;
    void settle(params).then((outcome) => {
      if ("home" in outcome) router.replace("/");
      else if ("failure" in outcome) setFailure(outcome.failure);
      else finish(outcome.result, outcome.next);
    });
    // Runs once, when the stored session is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasHydrated]);

  return (
    <AuthShell portal="user" title={t("google.title")} subtitle={t(failure ? "google.failedSubtitle" : "google.working")}>
      {failure ? (
        <div className="space-y-6">
          <div
            role="alert"
            data-testid="google-error"
            className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="size-5 shrink-0" />
            <div className="space-y-1.5">
              <p>{failure.message}</p>
              {failure.accountRole && failure.accountRole !== "user" && (
                <Link
                  href={loginPathFor(failure.accountRole)}
                  className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
                >
                  {t(GO_TO_PORTAL[failure.accountRole])}
                  <ArrowRight className="size-3.5" />
                </Link>
              )}
            </div>
          </div>
          <Link
            href="/login"
            className="flex h-11 w-full items-center justify-center rounded-lg bg-primary text-sm font-medium text-primary-foreground hover:bg-primary/90"
          >
            {t("google.backToLogin")}
          </Link>
        </div>
      ) : (
        <div className="flex justify-center py-8" aria-busy="true">
          <Loader2 className="size-8 animate-spin text-primary" />
        </div>
      )}
    </AuthShell>
  );
}
