"use client";

import { AlertCircle, ArrowRight, Loader2, Lock, Mail } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import type { TranslationKey } from "@/lib/i18n/translations";
import { homePathFor, loginPathFor, type Role } from "@/lib/portal";
import { getEmailError, getRequiredError } from "@/lib/validation";
import { login as loginRequest } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth-store";
import type { AuthUser } from "@/types/auth";

const GO_TO_PORTAL: Record<Role, TranslationKey> = {
  user: "login.goToUserPortal",
  lawyer: "login.goToLawyerPortal",
  admin: "login.goToAdminPortal",
};

type WrongPortalError = {
  response?: { status?: number; data?: { data?: { accountRole?: Role } } };
};

// The backend answers an account of another role with 403 and its role, so
// the form can link to the page that account belongs on.
function getAccountRole(err: unknown): Role | null {
  const response = (err as WrongPortalError)?.response;
  if (response?.status !== 403) return null;
  return response.data?.data?.accountRole ?? null;
}

// The email/password form of the three sign-in pages (/login,
// /lawyer/login, /admin/login); each page draws its own frame around it.
// Someone already signed in on this portal is sent straight to its home.
export function LoginForm({
  portal,
  emailLabel,
  emailPlaceholder = "ban@example.com",
  passwordPlaceholder = "••••••••",
  submitLabel,
  submittingLabel,
  onLoggedIn,
}: {
  portal: Role;
  emailLabel?: string;
  emailPlaceholder?: string;
  passwordPlaceholder?: string;
  submitLabel: string;
  submittingLabel: string;
  // Where to go after signing in; defaults to the portal's home.
  onLoggedIn?: (user: AuthUser) => void;
}) {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const { t } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [otherPortal, setOtherPortal] = useState<Role | null>(null);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();

  // Only on arrival: after a sign-in, onLoggedIn decides where to go.
  useEffect(() => {
    if (hasHydrated && user?.role === portal && !isLoading) {
      router.replace(homePathFor(portal));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasHydrated]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOtherPortal(null);

    const nextEmailError =
      getEmailError(email, {
        required: t("validation.emailRequired"),
        invalid: t("validation.emailInvalid"),
      }) || undefined;
    const nextPasswordError =
      getRequiredError(password, t("validation.passwordRequired")) || undefined;
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    if (nextEmailError || nextPasswordError) return;

    setIsLoading(true);
    try {
      const { access_token, user: loggedInUser } = await loginRequest({
        email,
        password,
        portal,
      });
      login(access_token, loggedInUser);
      if (onLoggedIn) {
        onLoggedIn(loggedInUser);
      } else {
        router.push(homePathFor(portal));
      }
    } catch (err: unknown) {
      setError(getApiErrorMessage(err) || t("common.connectionError"));
      setOtherPortal(getAccountRole(err));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="size-5 shrink-0" />
          <div className="space-y-1.5">
            <p>{error}</p>
            {otherPortal && (
              <Link
                href={loginPathFor(otherPortal)}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-2"
              >
                {t(GO_TO_PORTAL[otherPortal])}
                <ArrowRight className="size-3.5" />
              </Link>
            )}
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="login-email"
          className="mb-1 block text-sm font-medium text-foreground"
        >
          {emailLabel ?? "Email"}
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Mail className="size-5 text-muted-foreground" />
          </div>
          <Input
            id="login-email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 pl-10"
            placeholder={emailPlaceholder}
            disabled={isLoading}
            aria-invalid={Boolean(emailError)}
          />
        </div>
        {emailError && (
          <p className="mt-1 text-xs text-destructive">{emailError}</p>
        )}
      </div>

      <div>
        <label
          htmlFor="login-password"
          className="mb-1 block text-sm font-medium text-foreground"
        >
          {t("common.password")}
        </label>
        <div className="relative">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Lock className="size-5 text-muted-foreground" />
          </div>
          <Input
            id="login-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-11 pl-10"
            placeholder={passwordPlaceholder}
            disabled={isLoading}
            aria-invalid={Boolean(passwordError)}
          />
        </div>
        {passwordError && (
          <p className="mt-1 text-xs text-destructive">{passwordError}</p>
        )}
        <div className="mt-1.5 text-right">
          <Link
            href="/forgot-password"
            className="text-xs font-medium text-primary hover:underline"
          >
            {t("login.forgotPassword")}
          </Link>
        </div>
      </div>

      <Button
        type="submit"
        className="h-11 w-full rounded-lg transition-colors"
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 className="mr-2 size-5 animate-spin" />
            {submittingLabel}
          </>
        ) : (
          submitLabel
        )}
      </Button>
    </form>
  );
}
