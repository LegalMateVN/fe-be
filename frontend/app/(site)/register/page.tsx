"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
  Phone,
  Scale,
  User,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiErrorMessage } from "@/lib/api-error";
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
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";

type AccountType = "user" | "lawyer";

type FieldErrors = {
  name?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  password?: string;
  confirmPassword?: string;
};

export default function RegisterPage() {
  return (
    <Suspense fallback={null}>
      <RegisterForm />
    </Suspense>
  );
}

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();

  // "?type=lawyer" comes from the "register as a lawyer" links on the home
  // page.
  const [accountType, setAccountType] = useState<AccountType>(() =>
    searchParams.get("type") === "lawyer" ? "lawyer" : "user",
  );
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const validate = (): FieldErrors => {
    const errors: FieldErrors = {
      name:
        getRequiredError(name, t("validation.nameRequired")) ||
        (name.trim().length < 4 ? t("validation.nameTooShort") : undefined),
      email: getEmailError(email, {
        required: t("validation.emailRequired"),
        invalid: t("validation.emailInvalid"),
      }) || undefined,
      phone: getPhoneError(phone, {
        required: t("validation.phoneRequired"),
        invalid: t("validation.phoneInvalid"),
      }) || undefined,
      dateOfBirth: getDateOfBirthError(dateOfBirth, {
        required: t("validation.dobRequired"),
        invalid: t("validation.dobInvalid"),
        tooYoung: t("validation.dobTooYoung"),
      }) || undefined,
      password: getPasswordError(password, {
        required: t("validation.passwordRequired"),
        tooShort: t("validation.passwordTooShort"),
        weak: t("validation.passwordWeak"),
      }) || undefined,
      confirmPassword: !confirmPassword
        ? t("validation.confirmPasswordRequired")
        : confirmPassword !== password
          ? t("common.passwordMismatch")
          : undefined,
    };

    return errors;
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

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
      });
      setSuccess(true);
      setTimeout(() => router.push("/login"), 900);
    } catch (err: unknown) {
      const serverErrorMessage = getApiErrorMessage(err);
      setError(serverErrorMessage || t("register.createError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="bg-muted/40 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 font-sans">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="bg-primary p-3 rounded-xl shadow-lg">
            <Scale className="text-primary-foreground w-8 h-8" />
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold text-foreground">
          {t("register.title")}
        </h2>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          {t("register.subtitle")}
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-card py-8 px-4 shadow sm:rounded-2xl sm:px-10 border border-border">
          <form className="space-y-5" onSubmit={handleRegister} noValidate>
            {error && (
              <div className="p-3 bg-destructive/10 text-destructive border border-destructive/20 rounded-lg text-sm flex items-center gap-2">
                <AlertCircle className="w-5 h-5 shrink-0" />
                <p>{error}</p>
              </div>
            )}

            {success && (
              <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-lg text-sm flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 shrink-0" />
                <p>
                  {accountType === "lawyer"
                    ? t("register.lawyerSuccessMessage")
                    : t("register.successMessage")}
                </p>
              </div>
            )}

            <div>
              <span className="block text-sm font-medium text-foreground mb-1">
                {t("register.accountTypeLabel")}
              </span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup">
                {(["user", "lawyer"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    role="radio"
                    aria-checked={accountType === type}
                    onClick={() => setAccountType(type)}
                    disabled={isLoading}
                    className={cn(
                      "rounded-lg border px-3 py-2.5 text-center text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60",
                      accountType === type
                        ? "border-primary bg-primary/5 font-medium text-primary ring-1 ring-primary"
                        : "border-border hover:border-primary/40 hover:bg-accent/40",
                    )}
                  >
                    {type === "lawyer"
                      ? t("register.accountTypeLawyer")
                      : t("register.accountTypeUser")}
                  </button>
                ))}
              </div>
              {accountType === "lawyer" && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {t("register.lawyerHint")}
                </p>
              )}
            </div>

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

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("register.hasAccount")}{" "}
            <Link
              href="/login"
              className="font-medium text-primary hover:underline"
            >
              {t("common.loginWord")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) {
    return null;
  }

  return <p className="mt-1 text-xs text-destructive">{message}</p>;
}
