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

// The lawyer edits the practice profile directly only before the first
// approval. While pending the admin is reviewing a snapshot of it; once
// approved, everything on it is what the admin vouched for — even the bio
// or the years of experience — so a change is a profile update request the
// admin approves (LawyerCredentialUpdateService).
export function canEditProfile(status: VerificationStatus): boolean {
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

// Profile update requests: only an approved lawyer can propose changes to
// what the admin vouched for (any field of the practice profile, education
// and work, documents) — before that, they edit the profile directly.
export function canRequestCredentialUpdate(
  status: VerificationStatus,
): boolean {
  return status === VerificationStatus.APPROVED;
}

// The fields of the practice profile an update request can change.
export interface ProfileFields {
  bio: string | null;
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  barAssociation: string | null;
  lawFirm: string | null;
  province: string | null;
  practiceAreaIds: number[];
}

const SCALAR_PROFILE_FIELDS = [
  'bio',
  'yearsOfExperience',
  'licenseNumber',
  'barAssociation',
  'lawFirm',
  'province',
] as const;

// Which fields differ; practice areas compare as a set.
export function changedProfileFields(
  current: ProfileFields,
  proposed: ProfileFields,
): (keyof ProfileFields)[] {
  const changed: (keyof ProfileFields)[] = SCALAR_PROFILE_FIELDS.filter(
    (field) => current[field] !== proposed[field],
  );
  const before = new Set(current.practiceAreaIds);
  if (
    before.size !== new Set(proposed.practiceAreaIds).size ||
    proposed.practiceAreaIds.some((id) => !before.has(id))
  ) {
    changed.push('practiceAreaIds');
  }
  return changed;
}

export interface CredentialUpdateCheckInput {
  current: ProfileFields;
  proposed: ProfileFields;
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

  const { proposed } = input;
  const missing = findMissingRequirements({
    bio: proposed.bio,
    yearsOfExperience: proposed.yearsOfExperience,
    licenseNumber: proposed.licenseNumber,
    barAssociation: proposed.barAssociation,
    practiceAreaCount: proposed.practiceAreaIds.length,
    documentTypes: resultingTypes,
  });

  return {
    hasChanges:
      changedProfileFields(input.current, proposed).length > 0 ||
      superseded.size > 0 ||
      input.newDocumentTypes.length > 0 ||
      removesExperience ||
      input.newExperienceCount > 0,
    missingRequirements: missing,
  };
}
