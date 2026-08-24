"use client";

import { AlertCircle, ArrowLeft, CheckCircle2, Loader2, Lock, Scale } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import React, { Suspense, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HeaderMenu } from "@/components/header-menu";
import { useTranslation } from "@/hooks/use-translation";
import { getApiErrorMessage } from "@/lib/api-error";
import { getPasswordError } from "@/lib/validation";
import { resetPassword } from "@/services/auth.service";

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetPasswordForm />
    </Suspense>
  );
}

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
  const token = searchParams.get("token") ?? "";

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | undefined>();
  const [confirmError, setConfirmError] = useState<string | undefined>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!token) {
      setError(t("resetPassword.invalidTokenError"));
      return;
    }

    const nextPasswordError =
      getPasswordError(newPassword, {
        required: t("validation.passwordRequired"),
        tooShort: t("validation.passwordTooShort"),
        weak: t("validation.passwordWeak"),
      }) || undefined;
    const nextConfirmError = !confirmPassword
      ? t("validation.confirmPasswordRequired")
      : confirmPassword !== newPassword
        ? t("common.passwordMismatch")
        : undefined;

    setPasswordError(nextPasswordError);
    setConfirmError(nextConfirmError);
    if (nextPasswordError || nextConfirmError) {
      return;
    }

    setIsLoading(true);

    try {
      await resetPassword({ token, newPassword });
      setSuccess(true);
      setTimeout(() => router.push("/login"), 1200);
    } catch (err: unknown) {
      const serverErrorMessage = getApiErrorMessage(err);
      setError(serverErrorMessage || t("resetPassword.genericError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-muted flex flex-col justify-center py-12 sm:px-6 lg:px-8 font-sans">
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
          {t("resetPassword.title")}
        </h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {t("resetPassword.subtitle")}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card py-8 px-4 shadow sm:rounded-2xl sm:px-10 border border-border">
          {success ? (
            <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-sm flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <p>{t("resetPassword.successMessage")}</p>
            </div>
          ) : (
            <form className="space-y-6" onSubmit={handleSubmit} noValidate>
              {error && (
                <div className="p-3 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  {t("resetPassword.newPasswordLabel")}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="pl-10 h-11"
                    placeholder={t("common.minPasswordPlaceholder")}
                    disabled={isLoading}
                    aria-invalid={Boolean(passwordError)}
                  />
                </div>
                {passwordError ? (
                  <p className="mt-1 text-xs text-destructive">{passwordError}</p>
                ) : (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t("register.passwordHint")}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  {t("common.confirmPassword")}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <Input
                    type="password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="pl-10 h-11"
                    placeholder={t("register.confirmPasswordPlaceholder")}
                    disabled={isLoading}
                    aria-invalid={Boolean(confirmError)}
                  />
                </div>
                {confirmError && (
                  <p className="mt-1 text-xs text-destructive">{confirmError}</p>
                )}
              </div>

              <Button
                type="submit"
                className="w-full h-11 rounded-lg transition-colors"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    {t("resetPassword.submitting")}
                  </>
                ) : (
                  t("resetPassword.submit")
                )}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            <Link
              href="/login"
              className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
            >
              <ArrowLeft className="h-4 w-4" />
              {t("resetPassword.backToLogin")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
