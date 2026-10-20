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
