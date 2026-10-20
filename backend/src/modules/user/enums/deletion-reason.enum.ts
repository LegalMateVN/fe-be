// Why a user deleted their own account (required, picked from a list on the
// profile page). OTHER comes with the user's own words in Users.deletionNote.
export enum DeletionReason {
  NO_LONGER_NEEDED = 'no_longer_needed',
  FOUND_ALTERNATIVE = 'found_alternative',
  POOR_EXPERIENCE = 'poor_experience',
  PRIVACY_CONCERN = 'privacy_concern',
  OTHER = 'other',
}
