import { LawyerDocumentType, VerificationStatus } from './enums/lawyer.enums';

// Pure rules for the lawyer verification flow (phase2-data-model.md §5),
// kept free of DB/Nest dependencies so they're unit-tested directly
// (lawyer-verification.rules.spec.ts). Services enforce them and then make
// the actual status change with a conditional UPDATE, so a concurrent
// request that already moved the status can't be overwritten.

// Credential fields an admin vouched for when approving. Once approved they
// can't be changed by the lawyer (a re-verification flow comes later).
export const SENSITIVE_PROFILE_FIELDS = [
  'licenseNumber',
  'barAssociation',
] as const;

export const REQUIRED_DOCUMENT_TYPES: readonly LawyerDocumentType[] = [
  LawyerDocumentType.LICENSE,
  LawyerDocumentType.BAR_CARD,
];

export type ProfileRequirement =
  | 'bio'
  | 'yearsOfExperience'
  | 'licenseNumber'
  | 'barAssociation'
  | 'practiceAreas'
  | 'licenseDocument'
  | 'barCardDocument';

const DOCUMENT_REQUIREMENT: Record<string, ProfileRequirement> = {
  [LawyerDocumentType.LICENSE]: 'licenseDocument',
  [LawyerDocumentType.BAR_CARD]: 'barCardDocument',
};

const OPEN_FOR_SUBMISSION = [
  VerificationStatus.DRAFT,
  VerificationStatus.REJECTED,
];

// While pending the admin is reviewing a snapshot of the profile, so nothing
// changes until they decide.
export function canEditProfile(status: VerificationStatus): boolean {
  return status !== VerificationStatus.PENDING;
}

export function canEditSensitiveFields(status: VerificationStatus): boolean {
  return OPEN_FOR_SUBMISSION.includes(status);
}

export function canManageDocuments(status: VerificationStatus): boolean {
  return OPEN_FOR_SUBMISSION.includes(status);
}

export function canSubmitForReview(status: VerificationStatus): boolean {
  return OPEN_FOR_SUBMISSION.includes(status);
}

export function canReview(status: VerificationStatus): boolean {
  return status === VerificationStatus.PENDING;
}

export interface SubmissionCheckInput {
  bio: string | null;
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  barAssociation: string | null;
  practiceAreaCount: number;
  documentTypes: LawyerDocumentType[];
}

// What still blocks "Gửi duyệt". Returned to the FE so it can point at each
// missing item instead of a generic error.
export function findMissingRequirements(
  input: SubmissionCheckInput,
): ProfileRequirement[] {
  const missing: ProfileRequirement[] = [];
  if (!input.bio?.trim()) missing.push('bio');
  if (input.yearsOfExperience === null) missing.push('yearsOfExperience');
  if (!input.licenseNumber?.trim()) missing.push('licenseNumber');
  if (!input.barAssociation?.trim()) missing.push('barAssociation');
  if (input.practiceAreaCount === 0) missing.push('practiceAreas');
  for (const type of REQUIRED_DOCUMENT_TYPES) {
    if (!input.documentTypes.includes(type)) {
      missing.push(DOCUMENT_REQUIREMENT[type]);
    }
  }
  return missing;
}
