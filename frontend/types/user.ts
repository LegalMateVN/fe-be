export type UserRole = "user" | "admin" | "lawyer" | "accountant";

export type DeletionReason =
  | "no_longer_needed"
  | "found_alternative"
  | "poor_experience"
  | "privacy_concern"
  | "other";

export interface User {
  id: number | string;
  email: string;
  name?: string;
  role?: UserRole;
  phone?: string;
  dateOfBirth?: string;
  isActive?: boolean;
  avatarUrl?: string | null;
  created_At?: string;
  updated_At?: string;
  // Set only on soft-deleted accounts (the admin's "deleted" filter):
  // deletedById is the user's own id for a self-deletion; purgeAt is when
  // the account and its data are permanently removed.
  deletedAt?: string | null;
  deletedById?: number | null;
  purgeAt?: string | null;
  // Only on the admin's deleted list: what the wallet still holds, and
  // whether a forced delete already wrote it out.
  walletBalance?: number;
  walletRefunded?: boolean;
  // Self-deletions only; deletionNote is the user's own words for "other".
  deletionReason?: DeletionReason | null;
  deletionNote?: string | null;
  // When this account agreed to the legal documents at sign-up, and to
  // which version (lib/legal.ts). Null for older accounts and admins.
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
}

export interface CreateUserPayload {
  email: string;
  password: string;
  name: string;
  phone: string;
  dateOfBirth: string;
}

export interface UpdateUserPayload {
  name?: string;
  phone?: string;
  dateOfBirth?: string;
  isActive?: boolean;
}

export interface UpdateProfilePayload {
  name?: string;
  phone?: string;
  dateOfBirth?: string;
}

// password for an account that has one; otherwise the code mailed by
// requestDeletionCode (an account made through Google).
export interface DeleteAccountPayload {
  password?: string;
  code?: string;
  reason: DeletionReason;
  note?: string;
}

// How the account can sign in (GET /users/me/sign-in-methods).
export interface SignInMethods {
  password: boolean;
  google: boolean;
}

export interface IssuedDeletionCode {
  // Masked, e.g. "ng***@example.com".
  sentTo: string;
  expiresAt: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}
