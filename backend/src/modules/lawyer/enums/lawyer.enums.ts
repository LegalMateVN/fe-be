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
// id_card = CCCD, degree = bằng cấp (backs an education entry).
export enum LawyerDocumentType {
  LICENSE = 'license',
  BAR_CARD = 'bar_card',
  ID_CARD = 'id_card',
  DEGREE = 'degree',
  OTHER = 'other',
}

// ACTIVE = part of the profile. PENDING = proposed by a credential update
// request that isn't approved yet. SUPERSEDED = replaced by an approved
// update; kept (file included) so old and new versions can be compared.
export enum LawyerDocumentStatus {
  ACTIVE = 'active',
  PENDING = 'pending',
  SUPERSEDED = 'superseded',
}

// Same lifecycle as LawyerDocumentStatus, for education and work entries:
// once approved they change only through a credential update request.
export enum LawyerExperienceStatus {
  ACTIVE = 'active',
  PENDING = 'pending',
  SUPERSEDED = 'superseded',
}

// DRAFT and CANCELLED only occur on credential update requests: an initial
// review request is created already pending and can't be withdrawn.
export enum VerificationRequestStatus {
  DRAFT = 'draft',
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  CANCELLED = 'cancelled',
}

// INITIAL = the first review of the whole profile. UPDATE = an approved
// lawyer's proposed change to their credentials (license number, bar
// association, documents), applied only when an admin approves it.
export enum VerificationRequestType {
  INITIAL = 'initial',
  UPDATE = 'update',
}

// How a service is delivered. Mirrors lawyerservices_channel_enum
// (CreateLawyerServicesAndAvailabilities1700000000036); a consultation
// copies it at hire time.
export enum ServiceChannel {
  CHAT = 'chat',
  CALL = 'call',
}
