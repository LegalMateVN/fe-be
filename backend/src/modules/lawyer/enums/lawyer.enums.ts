// Values mirror the Postgres enums created in CreateLawyerTables1700000000031.

// Profile review state, separate from the account state (Users.isActive) —
// see phase2-data-model.md §5.
export enum VerificationStatus {
  DRAFT = 'draft',
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}

// Drives "Tư vấn ngay" (instant consultations, step 3–6). Stays OFFLINE
// until the realtime gateway exists.
export enum AvailabilityStatus {
  OFFLINE = 'offline',
  ONLINE = 'online',
  AVAILABLE_NOW = 'available_now',
  BUSY = 'busy',
}

export enum ExperienceType {
  EDUCATION = 'education',
  WORK = 'work',
}

// license = chứng chỉ hành nghề luật sư, bar_card = thẻ luật sư,
// id_card = CCCD.
export enum LawyerDocumentType {
  LICENSE = 'license',
  BAR_CARD = 'bar_card',
  ID_CARD = 'id_card',
  OTHER = 'other',
}

export enum VerificationRequestStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
}
