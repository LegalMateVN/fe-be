import {
  ExperienceType,
  LawyerDocumentType,
  VerificationStatus,
} from './enums/lawyer.enums';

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

// Education and work entries are edited directly only before the first
// approval (the admin reviews them with the rest of the profile); after it,
// through a credential update request, like the documents.
export function canManageExperiences(status: VerificationStatus): boolean {
  return OPEN_FOR_SUBMISSION.includes(status);
}

// A current workplace (no end date) needs its address — the admin checks it
// and may call to confirm. Past workplaces and education don't.
export function needsWorkAddress(
  type: ExperienceType,
  toDate: string | null,
): boolean {
  return type === ExperienceType.WORK && toDate === null;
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
  missing.push(...findMissingDocuments(input.documentTypes));
  return missing;
}

function findMissingDocuments(
  documentTypes: LawyerDocumentType[],
): ProfileRequirement[] {
  return REQUIRED_DOCUMENT_TYPES.filter(
    (type) => !documentTypes.includes(type),
  ).map((type) => DOCUMENT_REQUIREMENT[type]);
}

// Credential update requests: only an approved lawyer can propose changes
// to what the admin vouched for (license number, bar association,
// documents) — before that, they edit the profile directly.
export function canRequestCredentialUpdate(
  status: VerificationStatus,
): boolean {
  return status === VerificationStatus.APPROVED;
}

interface Credentials {
  licenseNumber: string | null;
  barAssociation: string | null;
}

export interface CredentialUpdateCheckInput {
  current: Credentials;
  proposed: Credentials;
  activeDocuments: { id: number; type: LawyerDocumentType }[];
  supersedeDocumentIds: number[];
  newDocumentTypes: LawyerDocumentType[];
  activeExperienceIds: number[];
  supersedeExperienceIds: number[];
  newExperienceCount: number;
}

export interface CredentialUpdateCheck {
  hasChanges: boolean;
  // What the profile would be missing once the request is applied.
  missingRequirements: ProfileRequirement[];
}

// Whether a credential update request can be submitted: it must change
// something, and the profile it would produce must still meet the same
// requirements as a first submission (e.g. the bar card can't be replaced
// without uploading a new one).
export function checkCredentialUpdate(
  input: CredentialUpdateCheckInput,
): CredentialUpdateCheck {
  const activeIds = new Set(input.activeDocuments.map((doc) => doc.id));
  const superseded = new Set(
    input.supersedeDocumentIds.filter((id) => activeIds.has(id)),
  );
  const activeExperienceIds = new Set(input.activeExperienceIds);
  const removesExperience = input.supersedeExperienceIds.some((id) =>
    activeExperienceIds.has(id),
  );
  const resultingTypes = [
    ...input.activeDocuments
      .filter((doc) => !superseded.has(doc.id))
      .map((doc) => doc.type),
    ...input.newDocumentTypes,
  ];

  const missing: ProfileRequirement[] = [];
  if (!input.proposed.licenseNumber?.trim()) missing.push('licenseNumber');
  if (!input.proposed.barAssociation?.trim()) missing.push('barAssociation');
  missing.push(...findMissingDocuments(resultingTypes));

  return {
    hasChanges:
      input.proposed.licenseNumber !== input.current.licenseNumber ||
      input.proposed.barAssociation !== input.current.barAssociation ||
      superseded.size > 0 ||
      input.newDocumentTypes.length > 0 ||
      removesExperience ||
      input.newExperienceCount > 0,
    missingRequirements: missing,
  };
}
