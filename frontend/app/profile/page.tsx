"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  CalendarDays,
  CheckCircle,
  Camera,
  KeyRound,
  Loader2,
  LockKeyhole,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  User,
} from "lucide-react";

import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DeleteAccountSection } from "@/components/delete-account-section";
import { HeaderMenu } from "@/components/header-menu";
import { useDocumentTitle } from "@/hooks/use-document-title";
import { getApiErrorMessage } from "@/lib/api-error";
import { getDateOfBirthError, getPasswordError } from "@/lib/validation";
import * as userService from "@/services/user.service";
import { useAuthStore } from "@/store/auth-store";
import type { AuthUser } from "@/types/auth";
import type { User as UserProfile } from "@/types/user";
import { useTranslation } from "@/hooks/use-translation";
import type { Locale } from "@/store/locale-store";
import { translate } from "@/lib/i18n/translations";

function formatDateForInput(value?: string) {
  if (!value) {
    return "";
  }

  return value.slice(0, 10);
}

function formatDate(value: string | undefined, locale: Locale) {
  if (!value) {
    return translate(locale, "profile.noData");
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return translate(locale, "profile.noData");
  }

  return new Intl.DateTimeFormat(locale === "en" ? "en-US" : "vi-VN").format(
    date,
  );
}

function toAuthUser(user: UserProfile): AuthUser {
  return {
    id: user.id,
    name: user.name || "",
    email: user.email,
    phone: user.phone,
    dateOfBirth: user.dateOfBirth,
    isActive: user.isActive,
    avatarUrl: user.avatarUrl,
    created_At: user.created_At,
    updated_At: user.updated_At,
    role: user.role || "user",
  };
}

const AVATAR_ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const AVATAR_MAX_SIZE_BYTES = 3 * 1024 * 1024;

export default function ProfilePage() {
  const router = useRouter();
  const { t, locale } = useTranslation();
  useDocumentTitle(`${t("profile.title")} · LegalMate`);
  const user = useAuthStore((state) => state.user);
  const hasHydrated = useAuthStore((state) => state.hasHydrated);
  const updateStoredUser = useAuthStore((state) => state.updateUser);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [isProfileLoading, setIsProfileLoading] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [dobFieldError, setDobFieldError] = useState<string | undefined>();

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [newPasswordFieldError, setNewPasswordFieldError] = useState<
    string | undefined
  >();
  const [confirmPasswordFieldError, setConfirmPasswordFieldError] = useState<
    string | undefined
  >();

  const userName = user?.name || t("common.user");
  const userId = user?.id;
  const avatarChar = userName.charAt(0).toUpperCase();
  const avatarUrl = user?.avatarUrl;
  const backHref =
    user?.role === "admin"
      ? "/admin/dashboard"
      : user?.role === "lawyer"
        ? "/lawyer"
        : "/";

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);

  const handleAvatarFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) {
      return;
    }

    setAvatarError(null);

    if (!AVATAR_ALLOWED_TYPES.includes(file.type)) {
      setAvatarError(t("profile.avatarInvalidType"));
      return;
    }
    if (file.size > AVATAR_MAX_SIZE_BYTES) {
      setAvatarError(t("profile.avatarTooLarge"));
      return;
    }

    setIsUploadingAvatar(true);
    try {
      const updatedUser = await userService.uploadAvatar(file);
      updateStoredUser(toAuthUser(updatedUser));
    } catch (err: unknown) {
      setAvatarError(getApiErrorMessage(err) || t("profile.avatarUploadError"));
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setAvatarError(null);
    setIsUploadingAvatar(true);
    try {
      const updatedUser = await userService.removeAvatar();
      updateStoredUser(toAuthUser(updatedUser));
    } catch (err: unknown) {
      setAvatarError(getApiErrorMessage(err) || t("profile.avatarRemoveError"));
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  useEffect(() => {
    if (!hasHydrated) {
      return;
    }

    if (!userId) {
      router.push("/login");
      return;
    }

    let ignore = false;

    async function loadProfile() {
      setIsProfileLoading(true);
      setProfileError(null);

      try {
        const currentUser = await userService.getCurrentUser();

        if (ignore) {
          return;
        }

        updateStoredUser(toAuthUser(currentUser));
        setName(currentUser.name || "");
        setPhone(currentUser.phone || "");
        setDateOfBirth(formatDateForInput(currentUser.dateOfBirth));
      } catch (err: unknown) {
        if (!ignore) {
          setProfileError(getApiErrorMessage(err) || t("profile.loadError"));
        }
      } finally {
        if (!ignore) {
          setIsProfileLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      ignore = true;
    };
  }, [hasHydrated, router, updateStoredUser, userId]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    const nextDobError = dateOfBirth
      ? getDateOfBirthError(dateOfBirth, {
          required: t("validation.dobRequired"),
          invalid: t("validation.dobInvalid"),
          tooYoung: t("validation.dobTooYoung"),
        }) || undefined
      : undefined;

    setDobFieldError(nextDobError);
    if (nextDobError) {
      return;
    }

    setIsSavingProfile(true);

    try {
      const updatedUser = await userService.updateCurrentUser({
        name,
        phone,
        dateOfBirth,
      });

      updateStoredUser(toAuthUser(updatedUser));
      setProfileSuccess(t("profile.updateSuccess"));
    } catch (err: unknown) {
      setProfileError(getApiErrorMessage(err) || t("profile.updateError"));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    const nextNewPasswordError =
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

    setNewPasswordFieldError(nextNewPasswordError);
    setConfirmPasswordFieldError(nextConfirmError);
    if (nextNewPasswordError || nextConfirmError) {
      return;
    }

    setIsChangingPassword(true);

    try {
      await userService.changePassword({
        currentPassword,
        newPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(t("profile.changePasswordSuccess"));
    } catch (err: unknown) {
      setPasswordError(getApiErrorMessage(err) || t("profile.changePasswordError"));
    } finally {
      setIsChangingPassword(false);
    }
  };

  if (!hasHydrated || !user) {
    return null;
  }

  return (
    <main className="min-h-dvh bg-muted/40 text-foreground">
      <div className="fixed top-4 right-4 z-20">
        <HeaderMenu />
      </div>
      <div className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <Link
              href={backHref}
              className="mb-4 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-primary"
            >
              <ArrowLeft className="size-4" />
              {t("profile.back")}
            </Link>
            <h1 className="text-2xl font-bold">{t("profile.title")}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {t("profile.subtitle")}
            </p>
          </div>

          <div className="flex w-full items-center gap-3 rounded-lg border bg-card px-4 py-3 shadow-sm sm:w-auto">
            <Avatar className="size-10">
              {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
              <AvatarFallback className="bg-primary text-sm font-bold text-primary-foreground">
                {avatarChar}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold">{userName}</div>
              <div className="truncate text-xs text-muted-foreground">
                {user.email}
              </div>
            </div>
          </div>
        </div>

        <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="rounded-lg border bg-card p-5 shadow-sm">
            <div className="flex items-start gap-4">
              <div className="relative shrink-0">
                <Avatar className="size-16">
                  {avatarUrl && <AvatarImage src={avatarUrl} alt={userName} />}
                  <AvatarFallback className="bg-primary text-xl font-bold text-primary-foreground">
                    {avatarChar}
                  </AvatarFallback>
                </Avatar>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  disabled={isUploadingAvatar}
                  aria-label={t("profile.changeAvatar")}
                  className="absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full border bg-card text-muted-foreground shadow-sm transition-colors hover:text-primary disabled:opacity-50"
                >
                  {isUploadingAvatar ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Camera className="size-3.5" />
                  )}
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarFileChange}
                />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold">{userName}</h2>
                <p className="mt-1 truncate text-sm text-muted-foreground">
                  {user.email}
                </p>
                <Badge variant="outline" className="mt-3 gap-1.5">
                  <ShieldCheck className="size-3.5" />
                  {user.role === "admin"
                    ? t("profile.roleAdmin")
                    : user.role === "lawyer"
                      ? t("profile.roleLawyer")
                      : t("common.user")}
                </Badge>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleRemoveAvatar}
                    disabled={isUploadingAvatar}
                    className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
                  >
                    <Trash2 className="size-3.5" />
                    {t("profile.removeAvatar")}
                  </button>
                )}
              </div>
            </div>
            {avatarError && (
              <p className="mt-3 text-xs text-destructive">{avatarError}</p>
            )}

            <div className="mt-6 grid gap-3 text-sm">
              <InfoItem label={t("common.statusLabel")}>
                <span className="font-medium text-emerald-700 dark:text-emerald-300">
                  {user.isActive === false
                    ? t("common.statusLocked")
                    : t("common.statusActive")}
                </span>
              </InfoItem>
              <InfoItem label={t("profile.createdAtLabel")}>
                <span className="font-medium">
                  {formatDate(user.created_At, locale)}
                </span>
              </InfoItem>
            </div>
          </section>

          <div className="space-y-5">
            <section className="rounded-lg border bg-card p-5 shadow-sm">
              <div className="mb-5">
                <h2 className="text-lg font-semibold">{t("profile.updateSectionTitle")}</h2>
              </div>

              {isProfileLoading ? (
                <div className="flex items-center gap-2 rounded-lg border bg-muted/50 p-4 text-sm text-muted-foreground">
                  <Loader2 className="size-4 animate-spin text-primary" />
                  {t("profile.loadingProfile")}
                </div>
              ) : (
                <form
                  className="grid gap-4"
                  onSubmit={handleUpdateProfile}
                  noValidate
                >
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      icon={<User className="size-4" />}
                      id="profile-name"
                      label={t("profile.nameLabel")}
                    >
                      <Input
                        id="profile-name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={t("profile.namePlaceholder")}
                        className="h-11 pl-10"
                      />
                    </Field>

                    <Field
                      icon={<Mail className="size-4" />}
                      id="profile-email"
                      label="Email"
                    >
                      <Input
                        id="profile-email"
                        type="email"
                        value={user.email}
                        readOnly
                        className="h-11 bg-muted/60 pl-10 text-muted-foreground"
                      />
                    </Field>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field
                      icon={<Phone className="size-4" />}
                      id="profile-phone"
                      label={t("profile.phoneLabel")}
                    >
                      <Input
                        id="profile-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="0912345678"
                        className="h-11 pl-10"
                      />
                    </Field>

                    <Field
                      icon={<CalendarDays className="size-4" />}
                      id="profile-date-of-birth"
                      label={t("common.dob")}
                      note={
                        dobFieldError && (
                          <p className="mt-1 text-xs text-destructive">
                            {dobFieldError}
                          </p>
                        )
                      }
                    >
                      <Input
                        id="profile-date-of-birth"
                        type="date"
                        value={dateOfBirth}
                        onChange={(e) => setDateOfBirth(e.target.value)}
                        className="h-11 pl-10"
                        aria-invalid={Boolean(dobFieldError)}
                      />
                    </Field>
                  </div>

                  <FeedbackMessage type="error" message={profileError} />
                  <FeedbackMessage type="success" message={profileSuccess} />

                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      disabled={isSavingProfile}
                      className="h-10 w-full sm:w-auto"
                    >
                      {isSavingProfile ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Save className="size-4" />
                      )}
                      {isSavingProfile ? t("profile.saving") : t("profile.saveChanges")}
                    </Button>
                  </div>
                </form>
              )}
            </section>

            <section className="rounded-lg border bg-card p-5 shadow-sm">
              <div className="mb-5">
                <h2 className="text-lg font-semibold">{t("profile.changePasswordTitle")}</h2>
              </div>

              <form
                className="grid gap-4"
                onSubmit={handleChangePassword}
                noValidate
              >
                <Field
                  icon={<LockKeyhole className="size-4" />}
                  id="current-password"
                  label={t("profile.currentPasswordLabel")}
                >
                  <Input
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder={t("profile.currentPasswordPlaceholder")}
                    className="h-11 pl-10"
                  />
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    icon={<LockKeyhole className="size-4" />}
                    id="new-password"
                    label={t("profile.newPasswordLabel")}
                    note={
                      newPasswordFieldError ? (
                        <p className="mt-1 text-xs text-destructive">
                          {newPasswordFieldError}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-muted-foreground">
                          {t("register.passwordHint")}
                        </p>
                      )
                    }
                  >
                    <Input
                      id="new-password"
                      type="password"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder={t("common.minPasswordPlaceholder")}
                      className="h-11 pl-10"
                      aria-invalid={Boolean(newPasswordFieldError)}
                    />
                  </Field>

                  <Field
                    icon={<KeyRound className="size-4" />}
                    id="confirm-password"
                    label={t("common.confirmPassword")}
                    note={
                      confirmPasswordFieldError && (
                        <p className="mt-1 text-xs text-destructive">
                          {confirmPasswordFieldError}
                        </p>
                      )
                    }
                  >
                    <Input
                      id="confirm-password"
                      type="password"
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder={t("profile.confirmNewPasswordPlaceholder")}
                      className="h-11 pl-10"
                      aria-invalid={Boolean(confirmPasswordFieldError)}
                    />
                  </Field>
                </div>

                <FeedbackMessage type="error" message={passwordError} />
                <FeedbackMessage type="success" message={passwordSuccess} />

                <div className="flex justify-end pt-2">
                  <Button
                    type="submit"
                    disabled={isChangingPassword}
                    className="h-10 w-full sm:w-auto"
                  >
                    {isChangingPassword ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <KeyRound className="size-4" />
                    )}
                    {isChangingPassword
                      ? t("profile.updatingPassword")
                      : t("profile.updatePasswordButton")}
                  </Button>
                </div>
              </form>
            </section>

            {user.role !== "admin" && <DeleteAccountSection />}
          </div>
        </div>
      </div>
    </main>
  );
}

function InfoItem({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="rounded-lg border bg-background px-3 py-2.5">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-1">{children}</div>
    </div>
  );
}

function FeedbackMessage({
  message,
  type,
}: {
  message: string | null;
  type: "error" | "success";
}) {
  if (!message) {
    return null;
  }

  const isError = type === "error";

  return (
    <div
      className={
        isError
          ? "flex items-center gap-2 rounded-lg border border-destructive/20 bg-destructive/10 px-3 py-2 text-sm text-destructive"
          : "flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300"
      }
    >
      {isError ? (
        <AlertCircle className="size-4 shrink-0" />
      ) : (
        <CheckCircle className="size-4 shrink-0" />
      )}
      <span>{message}</span>
    </div>
  );
}

function Field({
  children,
  icon,
  id,
  label,
  note,
}: {
  children: React.ReactNode;
  icon: React.ReactNode;
  id: string;
  label: string;
  note?: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium">
        {label}
      </label>
      <div className="relative">
        <div className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground">
          {icon}
        </div>
        {children}
      </div>
      {note}
    </div>
  );
}
