"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Calendar,
  Loader2,
  Lock,
  Mail,
  Phone,
  User,
} from "lucide-react";

import Link from "next/link";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { VerificationEmailSent } from "@/components/auth/verification-email";
import { getApiErrorMessage } from "@/lib/api-error";
import { legalHref } from "@/lib/legal";
import {
  getDateOfBirthError,
  getEmailError,
  getPasswordError,
  getPhoneError,
  getRequiredError,
} from "@/lib/validation";
import {
  register as registerRequest,
  registerLawyer as registerLawyerRequest,
} from "@/services/auth.service";
import { useRedirectSignedIn } from "@/hooks/use-redirect-signed-in";
import { useTranslation } from "@/hooks/use-translation";

type FieldErrors = {
  name?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  password?: string;
  confirmPassword?: string;
  acceptTerms?: string;
};

// The sign-up form of /register (clients) and /lawyer/register; each page
// draws its own frame. A new account has to open the link Keycloak emails
// before it can sign in, so success turns the form into "check your email".
export function RegisterForm({
  accountType,
}: {
  accountType: "user" | "lawyer";
}) {
  const { t } = useTranslation();
  useRedirectSignedIn();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  // Never ticked in advance: consent has to be the person's own act (Luật
  // Bảo vệ dữ liệu cá nhân 91/2025, Điều 9).
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The address the confirmation link went to, once signed up.
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {
      name:
        getRequiredError(name, t("validation.nameRequired")) ||
        (name.trim().length < 4 ? t("validation.nameTooShort") : undefined),
      email:
        getEmailError(email, {
          required: t("validation.emailRequired"),
          invalid: t("validation.emailInvalid"),
        }) || undefined,
      phone:
        getPhoneError(phone, {
          required: t("validation.phoneRequired"),
          invalid: t("validation.phoneInvalid"),
        }) || undefined,
      dateOfBirth:
        getDateOfBirthError(dateOfBirth, {
          required: t("validation.dobRequired"),
          invalid: t("validation.dobInvalid"),
          tooYoung: t("validation.dobTooYoung"),
        }) || undefined,
      password:
        getPasswordError(password, {
          required: t("validation.passwordRequired"),
          tooShort: t("validation.passwordTooShort"),
          weak: t("validation.passwordWeak"),
        }) || undefined,
      confirmPassword: !confirmPassword
        ? t("validation.confirmPasswordRequired")
        : confirmPassword !== password
          ? t("common.passwordMismatch")
          : undefined,
      acceptTerms: acceptTerms ? undefined : t("legal.required"),
    };

    return errors;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const errors = validate();
    setFieldErrors(errors);
    if (Object.values(errors).some(Boolean)) {
      return;
    }

    setIsLoading(true);

    try {
      const request =
        accountType === "lawyer" ? registerLawyerRequest : registerRequest;
      await request({
        name,
        email,
        phone,
        password,
        dateOfBirth,
        acceptTerms,
      });
      setSentTo(email.trim());
    } catch (err: unknown) {
      const serverErrorMessage = getApiErrorMessage(err);
      setError(serverErrorMessage || t("register.createError"));
    } finally {
      setIsLoading(false);
    }
  };

  if (sentTo) {
    return <VerificationEmailSent email={sentTo} portal={accountType} />;
  }

  return (
    <form className="space-y-5" onSubmit={handleRegister} noValidate>
      {error && (
        <div className="p-3 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p>{error}</p>
        </div>
      )}

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          {t("register.nameLabel")}
        </label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <User className="h-5 w-5 text-muted-foreground" />
          </div>
          <Input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="pl-10 h-11"
            placeholder={t("register.namePlaceholder")}
            disabled={isLoading}
            aria-invalid={Boolean(fieldErrors.name)}
          />
        </div>
        <FieldError message={fieldErrors.name} />
      </div>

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
            placeholder="ban@example.com"
            disabled={isLoading}
            aria-invalid={Boolean(fieldErrors.email)}
          />
        </div>
        <FieldError message={fieldErrors.email} />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            {t("register.phoneLabel")}
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Phone className="h-5 w-5 text-muted-foreground" />
            </div>
            <Input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="pl-10 h-11"
              placeholder="0912345678"
              disabled={isLoading}
              aria-invalid={Boolean(fieldErrors.phone)}
            />
          </div>
          <FieldError message={fieldErrors.phone} />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            {t("common.dob")}
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Calendar className="h-5 w-5 text-muted-foreground" />
            </div>
            <Input
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              className="pl-10 h-11"
              disabled={isLoading}
              aria-invalid={Boolean(fieldErrors.dateOfBirth)}
            />
          </div>
          <FieldError message={fieldErrors.dateOfBirth} />
        </div>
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
            placeholder={t("common.minPasswordPlaceholder")}
            disabled={isLoading}
            aria-invalid={Boolean(fieldErrors.password)}
          />
        </div>
        {fieldErrors.password ? (
          <FieldError message={fieldErrors.password} />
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
            aria-invalid={Boolean(fieldErrors.confirmPassword)}
          />
        </div>
        <FieldError message={fieldErrors.confirmPassword} />
      </div>

      <div>
        <label className="flex items-start gap-2.5 text-sm text-foreground">
          <input
            type="checkbox"
            data-testid="register-accept-terms"
            checked={acceptTerms}
            onChange={(e) => setAcceptTerms(e.target.checked)}
            disabled={isLoading}
            aria-invalid={Boolean(fieldErrors.acceptTerms)}
            className="mt-0.5 size-4 shrink-0 accent-primary"
          />
          <span className="leading-relaxed">
            {t("legal.agreePrefix")}{" "}
            <TermsLink href={legalHref("terms-of-use")}>
              {t("legal.termsOfUse")}
            </TermsLink>
            {accountType === "lawyer" ? (
              <>
                {", "}
                <TermsLink href={legalHref("privacy-policy")}>
                  {t("legal.privacyPolicy")}
                </TermsLink>{" "}
                {t("legal.and")}{" "}
                <TermsLink href={legalHref("lawyer-terms")}>
                  {t("legal.lawyerTerms")}
                </TermsLink>
              </>
            ) : (
              <>
                {" "}
                {t("legal.and")}{" "}
                <TermsLink href={legalHref("privacy-policy")}>
                  {t("legal.privacyPolicy")}
                </TermsLink>
              </>
            )}
            .
          </span>
        </label>
        <FieldError message={fieldErrors.acceptTerms} />
      </div>

      <Button
        type="submit"
        className="w-full h-11 rounded-lg transition-colors"
        disabled={isLoading}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-5 h-5 mr-2 animate-spin" />
            {t("register.submitting")}
          </>
        ) : (
          t("common.registerWord")
        )}
      </Button>
    </form>
  );
}

// A document opens in a new tab so the form keeps what was typed.
export function TermsLink({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      target="_blank"
      rel="noopener"
      className="font-medium text-primary underline underline-offset-2"
    >
      {children}
    </Link>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-1 text-xs text-destructive">{message}</p>;
}
