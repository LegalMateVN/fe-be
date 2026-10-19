"use client";

import { AlertCircle, Loader2, Lock, Mail, Scale } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import React, { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
import { getEmailError, getRequiredError } from "@/lib/validation";
import { login as loginRequest } from "@/services/auth.service";
import { useAuthStore } from "@/store/auth-store";
import { useChatStore } from "@/store/chat-store";
import { HeaderMenu } from "@/components/header-menu";
import { useTranslation } from "@/hooks/use-translation";

export default function LoginPage() {
  const router = useRouter();
  const login = useAuthStore((state) => state.login);
  const { t } = useTranslation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | undefined>();
  const [passwordError, setPasswordError] = useState<string | undefined>();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const nextEmailError =
      getEmailError(email, {
        required: t("validation.emailRequired"),
        invalid: t("validation.emailInvalid"),
      }) || undefined;
    const nextPasswordError =
      getRequiredError(password, t("validation.passwordRequired")) ||
      undefined;

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);
    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsLoading(true);

    try {
      const { access_token, user } = await loginRequest({ email, password });
      login(access_token, user);
      if (user.role === "admin") {
        // Admin is managed separately under /admin, it doesn't share the
        // chat UI.
        router.push("/admin/dashboard");
        return;
      }
      if (user.role === "lawyer") {
        // Lawyers manage their profile/consultations under /lawyer.
        router.push("/lawyer");
        return;
      }
      // Goes straight to the "new conversation" screen after login,
      // rather than automatically reopening the most recent session —
      // fetchSessions() on the chat page will keep this draft
      // (activeSessionId < 0) instead of selecting session[0].
      useChatStore.getState().createNewSession();
      router.push("/");
    } catch (err: unknown) {
      const serverErrorMessage = getApiErrorMessage(err);
      setError(serverErrorMessage || t("common.connectionError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh bg-muted flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
      <div className="fixed top-4 right-4 z-20">
        <HeaderMenu />
      </div>
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-primary p-3 rounded-xl shadow-lg">
            <Scale className="text-primary-foreground w-8 h-8" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground">
          {t("login.title")}
        </h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {t("login.subtitle")}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card py-8 px-4 shadow sm:rounded-2xl sm:px-10 border border-border">
          <form className="space-y-6" onSubmit={handleLogin} noValidate>
            {error && (
              <div className="p-3 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Email
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Mail className="h-5 w-5 text-muted-foreground" />
                </div>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 h-11"
                  placeholder="admin@example.com"
                  disabled={isLoading}
                  aria-invalid={Boolean(emailError)}
                />
              </div>
              {emailError && (
                <p className="mt-1 text-xs text-destructive">{emailError}</p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                {t("common.password")}
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <Lock className="h-5 w-5 text-muted-foreground" />
                </div>
                <Input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 h-11"
                  placeholder="••••••••"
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
              className="w-full h-11 rounded-lg transition-colors"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                  {t("login.submitting")}
                </>
              ) : (
                t("common.loginWord")
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("login.noAccount")}{" "}
            <Link
              href="/register"
              className="font-medium text-primary hover:underline"
            >
              {t("common.registerWord")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
