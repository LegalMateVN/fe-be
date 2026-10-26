import type { TranslationKey } from "@/lib/i18n/translations";
import type { DeletionReason } from "@/types/user";

// In the order the profile page lists them; "other" last, with a note.
export const DELETION_REASONS: DeletionReason[] = [
  "no_longer_needed",
  "found_alternative",
  "poor_experience",
  "privacy_concern",
  "other",
];

export const DELETION_REASON_LABEL: Record<DeletionReason, TranslationKey> = {
  no_longer_needed: "deletionReason.no_longer_needed",
  found_alternative: "deletionReason.found_alternative",
  poor_experience: "deletionReason.poor_experience",
  privacy_concern: "deletionReason.privacy_concern",
  other: "deletionReason.other",
};

// Why an account can't be deleted yet; the backend sends these in the
// error's `data` (phase2-data-model.md §7).
export type DeletionBlocker =
  | "walletBalance"
  | "pendingWithdrawal"
  | "activeConsultation";

export const DELETION_BLOCKER_LABEL: Record<DeletionBlocker, TranslationKey> = {
  walletBalance: "adminUsers.blockerWalletBalance",
  pendingWithdrawal: "adminUsers.blockerPendingWithdrawal",
  activeConsultation: "adminUsers.blockerActiveConsultation",
};

const BLOCKERS: DeletionBlocker[] = [
  "walletBalance",
  "pendingWithdrawal",
  "activeConsultation",
];

// Returns null when the failure was something else entirely.
export function getDeletionBlockers(err: unknown): DeletionBlocker[] | null {
  const data = (
    err as { response?: { data?: { data?: unknown } } } | null
  )?.response?.data?.data;
  if (!Array.isArray(data)) return null;
  const blockers = data.filter((item): item is DeletionBlocker =>
    BLOCKERS.includes(item as DeletionBlocker),
  );
  return blockers.length > 0 ? blockers : null;
}

// Money can be written out of the wallet; an unfinished consultation has to
// run its course first (cancelling one is step 4b).
export function canForceDelete(blockers: DeletionBlocker[]): boolean {
  return !blockers.includes("activeConsultation");
}
