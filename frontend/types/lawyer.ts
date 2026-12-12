import type { ConsultationStatus } from "@/types/consultation";
import type { PageQueryParams } from "@/types/pagination";
import type { PracticeAreaSummary } from "@/types/practice-area";

// Mirrors the response shapes built in the backend's
// src/modules/lawyer/lawyer.mapper.ts.

export type VerificationStatus = "draft" | "pending" | "approved" | "rejected";

export type VerificationRequestStatus =
  | "draft"
  | "pending"
  | "approved"
  | "rejected"
  | "cancelled";

// initial = first review of the profile; update = an approved lawyer's
// credential update request.
export type VerificationRequestType = "initial" | "update";

export type ExperienceType = "education" | "work";

export type LawyerDocumentType =
  | "license"
  | "bar_card"
  | "id_card"
  | "degree"
  | "other";

// What still blocks "Gửi duyệt" — see findMissingRequirements on the backend.
export type ProfileRequirement =
  | "bio"
  | "yearsOfExperience"
  | "licenseNumber"
  | "barAssociation"
  | "practiceAreas"
  | "licenseDocument"
  | "barCardDocument";

export interface LawyerUserSummary {
  id: number;
  name: string;
  email: string;
  phone: string;
  avatarUrl: string | null;
  isActive: boolean;
}

export interface LawyerExperience {
  id: number;
  type: ExperienceType;
  title: string;
  organization: string;
  // Workplace address — set for a current workplace (required there), null
  // for education.
  address: string | null;
  fromDate: string | null;
  toDate: string | null;
}

export interface LawyerDocument {
  id: number;
  type: LawyerDocumentType;
  fileName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

// A document replaced by an approved credential update — kept, not deleted.
export interface SupersededDocument extends LawyerDocument {
  supersededAt: string;
}

export interface LawyerPermissions {
  // Edit the practice profile directly — only before the first approval;
  // afterwards every change is a profile update request.
  canEditProfile: boolean;
  canManageDocuments: boolean;
  // Edit education/work entries directly — only before the first approval;
  // afterwards they change through the credential update request.
  canManageExperiences: boolean;
  canSubmitForReview: boolean;
  canRequestCredentialUpdate: boolean;
}

// The practice profile's own fields as an update request carries them.
export interface ProfileValues extends LawyerProfileFields {
  practiceAreas: Pick<PracticeAreaSummary, "id" | "name" | "nameEn">[];
}

// One profile update request, old → new. Mirrors
// toCredentialUpdateResponse in the backend's lawyer.mapper.ts.
export interface CredentialUpdate {
  id: number;
  status: Exclude<VerificationRequestStatus, "cancelled">;
  previous: ProfileValues;
  proposed: ProfileValues;
  // Pending/draft: active documents it will replace. Approved: the ones it
  // replaced (now superseded).
  supersededDocuments: LawyerDocument[];
  newDocuments: LawyerDocument[];
  // Same for education/work entries: an edit is one removed + one new.
  supersededExperiences: LawyerExperience[];
  newExperiences: LawyerExperience[];
  reason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  // Only meaningful while draft/pending.
  hasChanges: boolean;
  missingRequirements: ProfileRequirement[];
}

export type UpdateCredentialUpdatePayload = UpdateLawyerProfilePayload & {
  supersedeDocumentIds?: number[];
  supersedeExperienceIds?: number[];
};

interface LawyerProfileFields {
  bio: string | null;
  yearsOfExperience: number | null;
  licenseNumber: string | null;
  barAssociation: string | null;
  lawFirm: string | null;
  province: string | null;
}

export interface MyLawyerProfile extends LawyerProfileFields {
  id: number;
  slug: string;
  verificationStatus: VerificationStatus;
  rejectionReason: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  // What is stored; `busy` is derived from a consultation in progress and
  // only appears on the public profile.
  availabilityStatus: AvailabilityStatus;
  user: LawyerUserSummary;
  practiceAreas: PracticeAreaSummary[];
  experiences: LawyerExperience[];
  documents: LawyerDocument[];
  previousDocuments: SupersededDocument[];
  missingRequirements: ProfileRequirement[];
  credentialUpdate: CredentialUpdate | null;
  permissions: LawyerPermissions;
}

// undefined = leave unchanged, null = clear.
export type UpdateLawyerProfilePayload = {
  [K in keyof LawyerProfileFields]?: LawyerProfileFields[K];
} & { practiceAreaIds?: number[] };

export interface LawyerExperiencePayload {
  type: ExperienceType;
  title: string;
  organization: string;
  address: string | null;
  fromDate: string | null;
  toDate: string | null;
}

export interface LawyerAdminListItem {
  id: number;
  slug: string;
  verificationStatus: VerificationStatus;
  licenseNumber: string | null;
  barAssociation: string | null;
  province: string | null;
  submittedAt: string | null;
  approvedAt: string | null;
  createdAt: string;
  user: LawyerUserSummary;
  practiceAreas: PracticeAreaSummary[];
  hasPendingCredentialUpdate: boolean;
}

export interface LawyerProfileSnapshot extends LawyerProfileFields {
  name: string;
  email: string;
  phone: string;
  practiceAreas: { id: number; name: string }[];
  // address is absent in snapshots taken before workplace addresses existed.
  experiences: (Omit<LawyerExperience, "id" | "address"> & {
    address?: string | null;
  })[];
  documents: { id: number; type: LawyerDocumentType; fileName: string }[];
}

export interface LawyerVerificationRequest {
  id: number;
  type: VerificationRequestType;
  status: VerificationRequestStatus;
  reason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  reviewedBy: { id: number; name: string } | null;
  snapshot: LawyerProfileSnapshot;
}

export interface LawyerAdminDetail extends LawyerAdminListItem {
  rejectionReason: string | null;
  bio: string | null;
  yearsOfExperience: number | null;
  lawFirm: string | null;
  experiences: LawyerExperience[];
  documents: LawyerDocument[];
  previousDocuments: SupersededDocument[];
  // The credential update waiting for review, if any.
  credentialUpdate: CredentialUpdate | null;
  verificationRequests: LawyerVerificationRequest[];
  stats: {
    avgRating: number;
    reviewCount: number;
    completedCount: number;
    cancelCount: number;
    noShowCount: number;
  };
}

// "Tư vấn ngay" state — stays "offline" until the realtime gateway exists.
export type AvailabilityStatus = "offline" | "online" | "available_now" | "busy";

// A public lawyer card (GET /lawyers, backend toDirectoryItem): approved
// profiles of active accounts only, no contact or license details.
export interface LawyerDirectoryItem {
  slug: string;
  name: string;
  avatarUrl: string | null;
  bio: string | null;
  yearsOfExperience: number | null;
  lawFirm: string | null;
  province: string | null;
  practiceAreas: PracticeAreaSummary[];
  avgRating: number;
  reviewCount: number;
  completedCount: number;
  availabilityStatus: AvailabilityStatus;
  // Cheapest active service (VND), null when there is none.
  priceFrom: number | null;
}

// Backend LawyerDirectorySort.
export type LawyerDirectorySort =
  | "rating"
  | "reviews"
  | "experience"
  | "price_asc"
  | "price_desc";

export interface LawyerDirectoryQuery extends PageQueryParams {
  // Practice area slug.
  practiceArea?: string;
  // Part of the name.
  search?: string;
  // Exact value from GET /lawyers/provinces.
  province?: string;
  // Has an active service in [minPrice, maxPrice] (VND).
  minPrice?: number;
  maxPrice?: number;
  minRating?: number;
  // Can take an instant consultation right now.
  availableNow?: boolean;
  sort?: LawyerDirectorySort;
  // Comma-separated slugs (at most 10) — only these lawyers.
  slugs?: string;
}

export interface LawyerProvince {
  province: string;
  count: number;
}

// How a consultation is held — the client's choice when booking (backend
// ConsultationChannel). A service only says whether a call is on offer.
export type ConsultationChannel = "chat" | "call";

// An active service on the public profile (backend toPublicService).
export interface LawyerPublicService {
  id: number;
  name: string;
  description: string | null;
  // Whether this service may be hired as a call; chat is always possible.
  allowsCall: boolean;
  durationMinutes: number;
  // VND.
  price: number;
  allowScheduled: boolean;
  allowInstant: boolean;
  practiceArea: PracticeAreaSummary;
}

// Visible reviews per star.
export type RatingBreakdown = Record<1 | 2 | 3 | 4 | 5, number>;

// GET /lawyers/:slug (backend toPublicProfile) — still no contact or
// license details.
export interface LawyerPublicProfile extends LawyerDirectoryItem {
  barAssociation: string | null;
  isAcceptingRequests: boolean;
  memberSince: string | null;
  experiences: LawyerExperience[];
  services: LawyerPublicService[];
  ratingBreakdown: RatingBreakdown;
}

// GET /lawyers/me/preview: the lawyer's own page as users see it, in any
// verification status; isListed = users can see it (approved).
export interface LawyerPreview extends LawyerPublicProfile {
  isListed: boolean;
}

// GET /lawyers/:slug/reviews (backend toPublicReview).
export interface LawyerPublicReview {
  id: number;
  rating: number;
  comment: string | null;
  createdAt: string;
  // Masked ("Nguyễn V. A."), or null when the reviewer chose anonymous.
  reviewerName: string | null;
  serviceName: string;
  channel: ConsultationChannel;
}

export interface TimeRange {
  startAt: string;
  endAt: string;
}

// GET /lawyers/:slug/availability: open windows and booked time for the
// next scheduleHorizonDays, plus the PlatformSettings the panel explains.
export interface LawyerAvailability {
  from: string;
  to: string;
  windows: TimeRange[];
  busy: TimeRange[];
  rules: {
    slotStepMinutes: number;
    scheduleHorizonDays: number;
    requestResponseHours: number;
    instantResponseSeconds: number;
    cancelCutoffMinutes: number;
  };
}

// The lawyer's own services (GET /lawyers/me/services, backend
// toMyService): switched-off ones too.
export interface MyLawyerService extends LawyerPublicService {
  isActive: boolean;
  createdAt: string;
}

// The lower fee a new lawyer is charged for their first days
// (accountant-voucher.md § B8 L1), while it runs.
export interface NewLawyerFee {
  percent: number;
  standardPercent: number;
  endsAt: string;
}

// A fee programme the lawyer is in (§ B8 L2) that lowers their fee now.
export interface FeePromotionOffer {
  id: number;
  name: string;
  percent: number;
  endsAt: string;
  // The lawyer's limit at this fee and what is left; null = no limit.
  maxConsultations: number | null;
  remaining: number | null;
}

// GET /lawyers/me/fee: what a client hiring the lawyer now is charged —
// the lowest of the standard fee, the new-lawyer fee and the programmes.
export interface MyLawyerFee {
  platformFeePercent: number;
  newLawyerFee: NewLawyerFee | null;
  // Lowest first.
  feePromotions: FeePromotionOffer[];
}

export interface MyServicesResponse {
  services: MyLawyerService[];
  // A service must belong to one of the profile's practice areas.
  practiceAreas: PracticeAreaSummary[];
  rules: {
    slotStepMinutes: number;
    minServicePrice: number;
    maxServicePrice: number;
    platformFeePercent: number;
    // The new-lawyer fee while it runs, else null.
    newLawyerFee: NewLawyerFee | null;
    // Fee programmes that lower it now, lowest first.
    feePromotions: FeePromotionOffer[];
  };
  // Users only see services and hours once the profile is approved; until
  // then /lawyer/preview shows how they will look.
  isListed: boolean;
}

export interface LawyerServicePayload {
  practiceAreaId: number;
  name: string;
  description: string | null;
  allowsCall: boolean;
  durationMinutes: number;
  price: number;
  allowScheduled: boolean;
  allowInstant: boolean;
}

export type UpdateLawyerServicePayload = Partial<LawyerServicePayload> & {
  isActive?: boolean;
};

// A live booking inside one of the lawyer's windows. `withdrawable`: closing
// the window can still take it back (a request rejected, an accepted
// booking cancelled); false once it started or is past the cut-off.
export interface MyWindowBooking extends TimeRange {
  slug: string;
  status: ConsultationStatus;
  withdrawable: boolean;
}

// One open window of the lawyer's (GET /lawyers/me/availabilities).
export interface MyAvailabilityWindow extends TimeRange {
  id: number;
  // Live scheduled consultations inside it; while any, removing it means
  // taking them back (POST /lawyers/me/availabilities/:id/force-delete).
  booked: MyWindowBooking[];
}

export interface MyAvailabilityResponse {
  windows: MyAvailabilityWindow[];
  rules: { slotStepMinutes: number; scheduleHorizonDays: number };
  isListed: boolean;
}
