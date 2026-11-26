import { QueryFailedError } from 'typeorm';
import { PracticeArea } from '../practice-area/entities/practice-area.entity';
import { User } from '../user/entities/user.entity';
import { LawyerDocument } from './entities/lawyer-document.entity';
import type { RatingBreakdown } from '../review/review.service';
import { LawyerExperience } from './entities/lawyer-experience.entity';
import { LawyerProfile } from './entities/lawyer-profile.entity';
import { LawyerService } from './entities/lawyer-service.entity';
import {
  LawyerProfileSnapshot,
  LawyerVerificationRequest,
  ProposedCredentialChanges,
} from './entities/lawyer-verification-request.entity';
import {
  LawyerDocumentStatus,
  LawyerExperienceStatus,
  VerificationRequestStatus,
  VerificationRequestType,
} from './enums/lawyer.enums';
import {
  canEditProfile,
  canManageDocuments,
  canManageExperiences,
  canRequestCredentialUpdate,
  canSubmitForReview,
  checkCredentialUpdate,
  findMissingRequirements,
  ProfileFields,
} from './lawyer-verification.rules';

// Response shapes are built explicitly (there's no global
// ClassSerializerInterceptor), mainly so a document's objectKey never
// reaches the client — files are only reachable through signed view URLs.

export function toDocumentResponse(document: LawyerDocument) {
  return {
    id: document.id,
    type: document.type,
    fileName: document.fileName,
    mimeType: document.mimeType,
    size: document.size,
    createdAt: document.createdAt,
  };
}

export function toPracticeAreaResponse(area: PracticeArea) {
  return { id: area.id, name: area.name, nameEn: area.nameEn, slug: area.slug };
}

// Expects user.avatarUrl to be filled already (UserService.withAvatarUrl).
function toUserSummary(user: User) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl ?? null,
    isActive: user.isActive,
  };
}

// Newest first; entries without a start date go last.
export function sortExperiences(
  experiences: LawyerExperience[],
): LawyerExperience[] {
  return [...experiences].sort((a, b) => {
    if (a.fromDate === b.fromDate) return b.id - a.id;
    if (a.fromDate === null) return 1;
    if (b.fromDate === null) return -1;
    return b.fromDate.localeCompare(a.fromDate);
  });
}

// What the profile shows: proposed entries wait for their request, removed
// ones are kept only as history.
export function activeExperiences(profile: LawyerProfile): LawyerExperience[] {
  return profile.experiences.filter(
    (experience) => experience.status === LawyerExperienceStatus.ACTIVE,
  );
}

export function activeDocuments(profile: LawyerProfile): LawyerDocument[] {
  return profile.documents.filter(
    (doc) => doc.status === LawyerDocumentStatus.ACTIVE,
  );
}

// Replaced by approved credential updates, newest replacement first.
function supersededDocuments(profile: LawyerProfile): LawyerDocument[] {
  return profile.documents
    .filter((doc) => doc.status === LawyerDocumentStatus.SUPERSEDED)
    .sort(
      (a, b) =>
        (b.supersededAt?.getTime() ?? 0) - (a.supersededAt?.getTime() ?? 0),
    );
}

function toSupersededDocumentResponse(document: LawyerDocument) {
  return {
    ...toDocumentResponse(document),
    supersededAt: document.supersededAt,
  };
}

const OPEN_REQUEST_STATUSES = [
  VerificationRequestStatus.DRAFT,
  VerificationRequestStatus.PENDING,
];

export function isOpenRequest(request: LawyerVerificationRequest): boolean {
  return OPEN_REQUEST_STATUSES.includes(request.status);
}

// The credential update request the lawyer's page shows: the open one, or
// else the latest decided one (so its outcome — the rejection reason, or
// what changed — stays visible until the lawyer starts a new request).
// Cancelled requests are left out. Expects profile.verificationRequests
// loaded with proposedDocuments and supersededDocuments.
export function findLatestCredentialUpdate(
  profile: LawyerProfile,
): LawyerVerificationRequest | null {
  return (
    profile.verificationRequests
      .filter(
        (request) =>
          request.type === VerificationRequestType.UPDATE &&
          request.status !== VerificationRequestStatus.CANCELLED,
      )
      .sort((a, b) => b.id - a.id)[0] ?? null
  );
}

// The practice profile's own fields as an update request shows them, the
// areas with their names. nameEn falls back to the name for areas recorded
// in a snapshot, which only kept the name.
export interface ProfileValues {
  bio: string | null;
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  barAssociation: string | null;
  lawFirm: string | null;
  province: string | null;
  practiceAreas: { id: number; name: string; nameEn: string }[];
}

export function liveProfileValues(profile: LawyerProfile): ProfileValues {
  return {
    bio: profile.bio,
    yearsOfExperience: profile.yearsOfExperience,
    licenseNumber: profile.licenseNumber,
    barAssociation: profile.barAssociation,
    lawFirm: profile.lawFirm,
    province: profile.province,
    practiceAreas: profile.practiceAreas.map(({ id, name, nameEn }) => ({
      id,
      name,
      nameEn,
    })),
  };
}

function snapshotProfileValues(snapshot: LawyerProfileSnapshot): ProfileValues {
  return {
    bio: snapshot.bio,
    yearsOfExperience: snapshot.yearsOfExperience,
    licenseNumber: snapshot.licenseNumber,
    barAssociation: snapshot.barAssociation,
    lawFirm: snapshot.lawFirm,
    province: snapshot.province,
    practiceAreas: snapshot.practiceAreas.map(({ id, name }) => ({
      id,
      name,
      nameEn: name,
    })),
  };
}

// What a request proposes. A request from before it covered the whole
// profile has only the license number and bar association: the rest is
// `unchanged` (the live values while open, the snapshot once decided).
export function proposedProfileValues(
  proposed: ProposedCredentialChanges,
  unchanged: ProfileValues,
): ProfileValues {
  return {
    bio: proposed.bio !== undefined ? proposed.bio : unchanged.bio,
    yearsOfExperience:
      proposed.yearsOfExperience !== undefined
        ? proposed.yearsOfExperience
        : unchanged.yearsOfExperience,
    licenseNumber: proposed.licenseNumber,
    barAssociation: proposed.barAssociation,
    lawFirm:
      proposed.lawFirm !== undefined ? proposed.lawFirm : unchanged.lawFirm,
    province:
      proposed.province !== undefined ? proposed.province : unchanged.province,
    practiceAreas: proposed.practiceAreas ?? unchanged.practiceAreas,
  };
}

export function toProfileFields(values: ProfileValues): ProfileFields {
  const { practiceAreas, ...rest } = values;
  return { ...rest, practiceAreaIds: practiceAreas.map((area) => area.id) };
}

// Old → new for one profile update request. "Previous" values are the
// live ones while the request is open, and the ones recorded in its
// snapshot once decided (the profile has moved on by then).
export function toCredentialUpdateResponse(
  request: LawyerVerificationRequest,
  profile: LawyerProfile,
) {
  const isOpen = isOpenRequest(request);
  const previous = isOpen
    ? liveProfileValues(profile)
    : snapshotProfileValues(request.snapshot);
  const proposed: ProposedCredentialChanges = request.proposedChanges ?? {
    licenseNumber: previous.licenseNumber,
    barAssociation: previous.barAssociation,
    supersedeDocumentIds: [],
    supersedeExperienceIds: [],
  };
  const proposedValues = proposedProfileValues(proposed, previous);
  // Requests started before entries were reviewed have no such list.
  const supersedeExperienceIds = proposed.supersedeExperienceIds ?? [];
  const active = activeDocuments(profile);
  const supersedeIds = new Set(proposed.supersedeDocumentIds);
  const replaced = isOpen
    ? active.filter((doc) => supersedeIds.has(doc.id))
    : (request.supersededDocuments ?? []);
  const added = request.proposedDocuments ?? [];
  const liveExperiences = activeExperiences(profile);
  const removedExperienceIds = new Set(supersedeExperienceIds);
  const removedExperiences = isOpen
    ? liveExperiences.filter((item) => removedExperienceIds.has(item.id))
    : (request.supersededExperiences ?? []);
  const addedExperiences = request.proposedExperiences ?? [];
  const check = isOpen
    ? checkCredentialUpdate({
        current: toProfileFields(previous),
        proposed: toProfileFields(proposedValues),
        activeDocuments: active,
        supersedeDocumentIds: proposed.supersedeDocumentIds,
        newDocumentTypes: added.map((doc) => doc.type),
        activeExperienceIds: liveExperiences.map((item) => item.id),
        supersedeExperienceIds,
        newExperienceCount: addedExperiences.length,
      })
    : null;
  return {
    id: request.id,
    status: request.status,
    previous,
    proposed: proposedValues,
    supersededDocuments: replaced.map(toDocumentResponse),
    newDocuments: added.map(toDocumentResponse),
    // Pending/draft: entries it will remove (an edit is one removed + one
    // new). Approved: the ones it removed.
    supersededExperiences:
      sortExperiences(removedExperiences).map(toExperienceResponse),
    newExperiences: sortExperiences(addedExperiences).map(toExperienceResponse),
    reason: request.reason,
    submittedAt: request.submittedAt,
    reviewedAt: request.reviewedAt,
    // Only meaningful while the request is open (what "Gửi duyệt" needs).
    hasChanges: check?.hasChanges ?? true,
    missingRequirements: check?.missingRequirements ?? [],
  };
}

function toExperienceResponse(experience: LawyerExperience) {
  return {
    id: experience.id,
    type: experience.type,
    title: experience.title,
    organization: experience.organization,
    address: experience.address,
    fromDate: experience.fromDate,
    toDate: experience.toDate,
  };
}

// Profile + everything the lawyer's own page needs: what's still missing
// before "Gửi duyệt", which actions the current status allows (so the FE
// doesn't re-implement the rules), and the credential update request.
// Expects documents and verificationRequests (with proposedDocuments) loaded.
export function toMyProfileResponse(profile: LawyerProfile) {
  const status = profile.verificationStatus;
  const documents = activeDocuments(profile);
  const credentialUpdate = findLatestCredentialUpdate(profile);
  const hasOpenUpdate =
    credentialUpdate !== null && isOpenRequest(credentialUpdate);
  return {
    id: profile.id,
    slug: profile.slug,
    verificationStatus: status,
    rejectionReason: profile.rejectionReason,
    submittedAt: profile.submittedAt,
    approvedAt: profile.approvedAt,
    bio: profile.bio,
    yearsOfExperience: profile.yearsOfExperience,
    licenseNumber: profile.licenseNumber,
    barAssociation: profile.barAssociation,
    lawFirm: profile.lawFirm,
    province: profile.province,
    // Only what is stored (offline / online / available_now) — `busy` is
    // worked out from a consultation in progress, see
    // LawyerPresenceService.
    availabilityStatus: profile.availabilityStatus,
    user: toUserSummary(profile.user),
    practiceAreas: profile.practiceAreas.map(toPracticeAreaResponse),
    experiences: sortExperiences(activeExperiences(profile)).map(
      toExperienceResponse,
    ),
    documents: documents.map(toDocumentResponse),
    previousDocuments: supersededDocuments(profile).map(
      toSupersededDocumentResponse,
    ),
    missingRequirements: findMissingRequirements({
      bio: profile.bio,
      yearsOfExperience: profile.yearsOfExperience,
      licenseNumber: profile.licenseNumber,
      barAssociation: profile.barAssociation,
      practiceAreaCount: profile.practiceAreas.length,
      documentTypes: documents.map((document) => document.type),
    }),
    credentialUpdate: credentialUpdate
      ? toCredentialUpdateResponse(credentialUpdate, profile)
      : null,
    permissions: {
      canEditProfile: canEditProfile(status),
      // Same as canEditProfile now; kept for app builds that still read it.
      canEditSensitiveFields: canEditProfile(status),
      canManageDocuments: canManageDocuments(status),
      canManageExperiences: canManageExperiences(status),
      canSubmitForReview: canSubmitForReview(status),
      canRequestCredentialUpdate:
        canRequestCredentialUpdate(status) && !hasOpenUpdate,
    },
  };
}

export function toAdminListItem(
  profile: LawyerProfile,
  hasPendingCredentialUpdate: boolean,
) {
  return {
    id: profile.id,
    slug: profile.slug,
    verificationStatus: profile.verificationStatus,
    licenseNumber: profile.licenseNumber,
    barAssociation: profile.barAssociation,
    province: profile.province,
    submittedAt: profile.submittedAt,
    approvedAt: profile.approvedAt,
    createdAt: profile.createdAt,
    user: toUserSummary(profile.user),
    practiceAreas: profile.practiceAreas.map(toPracticeAreaResponse),
    hasPendingCredentialUpdate,
  };
}

// Public profile card: no email, phone, license number or review state.
// priceFrom is the cheapest active service (null when there is none).
export function toDirectoryItem(
  profile: LawyerProfile,
  priceFrom: number | null,
) {
  return {
    slug: profile.slug,
    name: profile.user.name,
    avatarUrl: profile.user.avatarUrl ?? null,
    bio: profile.bio,
    yearsOfExperience: profile.yearsOfExperience,
    lawFirm: profile.lawFirm,
    province: profile.province,
    practiceAreas: [...profile.practiceAreas]
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map(toPracticeAreaResponse),
    avgRating: profile.avgRating,
    reviewCount: profile.reviewCount,
    completedCount: profile.completedCount,
    availabilityStatus: profile.availabilityStatus,
    priceFrom,
  };
}

// Expects practiceArea loaded.
export function toPublicService(service: LawyerService) {
  return {
    id: service.id,
    name: service.name,
    description: service.description,
    allowsCall: service.allowsCall,
    durationMinutes: service.durationMinutes,
    price: service.price,
    allowScheduled: service.allowScheduled,
    allowInstant: service.allowInstant,
    practiceArea: toPracticeAreaResponse(service.practiceArea),
  };
}

// The lawyer's own list also shows switched-off services. Expects
// practiceArea loaded.
export function toMyService(service: LawyerService) {
  return {
    ...toPublicService(service),
    isActive: service.isActive,
    createdAt: service.createdAt,
  };
}

// The public profile page: the card plus what helps choose a lawyer and a
// service. Still no email, phone or license number. Expects experiences
// and services (active only, with practiceArea) loaded.
export function toPublicProfile(
  profile: LawyerProfile,
  ratingBreakdown: RatingBreakdown,
  commentedReviewCount: number,
) {
  const prices = profile.services.map((service) => service.price);
  return {
    ...toDirectoryItem(profile, prices.length ? Math.min(...prices) : null),
    barAssociation: profile.barAssociation,
    isAcceptingRequests: profile.isAcceptingRequests,
    memberSince: profile.approvedAt,
    experiences: sortExperiences(activeExperiences(profile)).map(
      toExperienceResponse,
    ),
    services: [...profile.services]
      .sort(
        (a, b) => a.price - b.price || a.durationMinutes - b.durationMinutes,
      )
      .map(toPublicService),
    ratingBreakdown,
    // Of reviewCount, the ones with a comment (the review filters' counts).
    commentedReviewCount,
  };
}

function toVerificationRequestResponse(request: LawyerVerificationRequest) {
  return {
    id: request.id,
    type: request.type,
    status: request.status,
    reason: request.reason,
    submittedAt: request.submittedAt,
    reviewedAt: request.reviewedAt,
    reviewedBy: request.reviewedBy
      ? { id: request.reviewedBy.id, name: request.reviewedBy.name }
      : null,
    snapshot: request.snapshot,
    proposedChanges: request.proposedChanges,
  };
}

// Drafts and cancelled requests are the lawyer's business, so the admin's
// history only lists submitted ones.
const HIDDEN_FROM_ADMIN = [
  VerificationRequestStatus.DRAFT,
  VerificationRequestStatus.CANCELLED,
];

// Expects documents and verificationRequests (with reviewedBy,
// proposedDocuments and supersededDocuments) loaded.
export function toAdminDetail(profile: LawyerProfile) {
  const pendingUpdate = profile.verificationRequests.find(
    (request) =>
      request.type === VerificationRequestType.UPDATE &&
      request.status === VerificationRequestStatus.PENDING,
  );
  return {
    ...toAdminListItem(profile, pendingUpdate !== undefined),
    rejectionReason: profile.rejectionReason,
    bio: profile.bio,
    yearsOfExperience: profile.yearsOfExperience,
    lawFirm: profile.lawFirm,
    experiences: sortExperiences(activeExperiences(profile)).map(
      toExperienceResponse,
    ),
    documents: activeDocuments(profile).map(toDocumentResponse),
    previousDocuments: supersededDocuments(profile).map(
      toSupersededDocumentResponse,
    ),
    credentialUpdate: pendingUpdate
      ? toCredentialUpdateResponse(pendingUpdate, profile)
      : null,
    verificationRequests: profile.verificationRequests
      .filter((request) => !HIDDEN_FROM_ADMIN.includes(request.status))
      .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime())
      .map(toVerificationRequestResponse),
    stats: {
      avgRating: profile.avgRating,
      reviewCount: profile.reviewCount,
      completedCount: profile.completedCount,
      cancelCount: profile.cancelCount,
      noShowCount: profile.noShowCount,
    },
  };
}

// True when `error` is Postgres' unique_violation on the given constraint
// or unique index — used to turn a DB-level guard into a clear 409.
export function isUniqueViolation(error: unknown, constraint: string): boolean {
  return hasDriverError(error, '23505', constraint);
}

// Postgres' exclusion_violation (an EXCLUDE constraint, e.g. overlapping
// time ranges) on the given constraint.
export function isExclusionViolation(
  error: unknown,
  constraint: string,
): boolean {
  return hasDriverError(error, '23P01', constraint);
}

// Postgres' foreign_key_violation: the row is still referenced (ON DELETE
// RESTRICT), e.g. a service some consultation was booked on.
export function isForeignKeyViolation(error: unknown): boolean {
  return hasDriverError(error, '23503');
}

function hasDriverError(
  error: unknown,
  code: string,
  constraint?: string,
): boolean {
  if (!(error instanceof QueryFailedError)) return false;
  const driverError = error.driverError as {
    code?: string;
    constraint?: string;
  };
  return (
    driverError.code === code &&
    (constraint === undefined || driverError.constraint === constraint)
  );
}
