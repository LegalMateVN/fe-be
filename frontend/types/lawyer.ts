import type { PracticeAreaSummary } from "@/types/practice-area";

// Mirrors the response shapes built in the backend's
// src/modules/lawyer/lawyer.mapper.ts.

export type VerificationStatus = "draft" | "pending" | "approved" | "rejected";

export type VerificationRequestStatus = "pending" | "approved" | "rejected";

export type ExperienceType = "education" | "work";

export type LawyerDocumentType = "license" | "bar_card" | "id_card" | "other";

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

export interface LawyerPermissions {
  canEditProfile: boolean;
  canEditSensitiveFields: boolean;
  canManageDocuments: boolean;
  canSubmitForReview: boolean;
}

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
  user: LawyerUserSummary;
  practiceAreas: PracticeAreaSummary[];
  experiences: LawyerExperience[];
  documents: LawyerDocument[];
  missingRequirements: ProfileRequirement[];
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
}

export interface LawyerProfileSnapshot extends LawyerProfileFields {
  name: string;
  email: string;
  phone: string;
  practiceAreas: { id: number; name: string }[];
  experiences: Omit<LawyerExperience, "id">[];
  documents: { id: number; type: LawyerDocumentType; fileName: string }[];
}

export interface LawyerVerificationRequest {
  id: number;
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
  verificationRequests: LawyerVerificationRequest[];
  stats: {
    avgRating: number;
    reviewCount: number;
    completedCount: number;
    cancelCount: number;
    noShowCount: number;
  };
}
