import 'account.dart';
import 'lawyer.dart';
import 'practice_area.dart';

// The lawyer's own practice profile, GET /lawyers/me (backend
// toMyProfileResponse), as much as the practice page reads. Every change
// on that page answers the whole profile again, except documents.

enum LawyerDocumentType {
  license,
  barCard,
  idCard,
  degree,
  other;

  // As sent to and read from the backend.
  String get wire => switch (this) {
    license => 'license',
    barCard => 'bar_card',
    idCard => 'id_card',
    degree => 'degree',
    other => 'other',
  };

  static LawyerDocumentType parse(Object? value) => switch (value) {
    'license' => license,
    'bar_card' => barCard,
    'id_card' => idCard,
    'degree' => degree,
    _ => other,
  };

  // What "Gửi duyệt" needs (findMissingRequirements on the backend).
  bool get required => this == license || this == barCard;
}

// What still blocks "Gửi duyệt", in the web checklist's order.
enum ProfileRequirement {
  bio,
  yearsOfExperience,
  licenseNumber,
  barAssociation,
  practiceAreas,
  licenseDocument,
  barCardDocument;

  static ProfileRequirement? parse(Object? value) {
    for (final requirement in values) {
      if (requirement.name == value) return requirement;
    }
    return null;
  }

  static List<ProfileRequirement> parseList(Object? value) => [
    for (final item in value as List? ?? const [])
      ?ProfileRequirement.parse(item),
  ];
}

class LawyerDocument {
  const LawyerDocument({
    required this.id,
    required this.type,
    required this.fileName,
    required this.mimeType,
    required this.size,
    required this.createdAt,
    this.supersededAt,
  });

  final int id;
  final LawyerDocumentType type;
  final String fileName;
  final String mimeType;
  final int size;
  final DateTime createdAt;
  // Set on a document an approved credential update replaced (kept, not
  // deleted).
  final DateTime? supersededAt;

  bool get isImage => mimeType.startsWith('image/');

  factory LawyerDocument.fromJson(Map<String, dynamic> json) => LawyerDocument(
    id: (json['id'] as num).toInt(),
    type: LawyerDocumentType.parse(json['type']),
    fileName: json['fileName'] as String? ?? '',
    mimeType: json['mimeType'] as String? ?? '',
    size: (json['size'] as num?)?.toInt() ?? 0,
    createdAt:
        DateTime.tryParse(json['createdAt'] as String? ?? '')?.toLocal() ??
        DateTime.fromMillisecondsSinceEpoch(0),
    supersededAt: DateTime.tryParse(json['supersededAt'] as String? ?? '')
        ?.toLocal(),
  );
}

// Which actions the status allows, worked out by the backend so the app
// doesn't repeat the rules.
class PracticePermissions {
  const PracticePermissions({
    this.canEditProfile = false,
    this.canManageDocuments = false,
    this.canManageExperiences = false,
    this.canSubmitForReview = false,
    this.canRequestCredentialUpdate = false,
  });

  // The practice profile directly: only before the first approval, then
  // every change is a profile update request.
  final bool canEditProfile;
  final bool canManageDocuments;
  // Education/work entries directly: only before the first approval, then
  // through a credential update request.
  final bool canManageExperiences;
  final bool canSubmitForReview;
  final bool canRequestCredentialUpdate;

  factory PracticePermissions.fromJson(Map<String, dynamic>? json) {
    bool flag(String key) => json?[key] as bool? ?? false;
    return PracticePermissions(
      canEditProfile: flag('canEditProfile'),
      canManageDocuments: flag('canManageDocuments'),
      canManageExperiences: flag('canManageExperiences'),
      canSubmitForReview: flag('canSubmitForReview'),
      canRequestCredentialUpdate: flag('canRequestCredentialUpdate'),
    );
  }
}

enum CredentialUpdateStatus {
  draft,
  pending,
  approved,
  rejected;

  static CredentialUpdateStatus parse(Object? value) => switch (value) {
    'pending' => pending,
    'approved' => approved,
    'rejected' => rejected,
    _ => draft,
  };

  bool get isOpen => this == draft || this == pending;
}

// The practice profile's own fields: what the profile shows, and what an
// update request had and proposes (backend ProfileValues).
class ProfileValues {
  const ProfileValues({
    this.bio,
    this.yearsOfExperience,
    this.licenseNumber,
    this.barAssociation,
    this.lawFirm,
    this.province,
    this.practiceAreas = const [],
  });

  final String? bio;
  final int? yearsOfExperience;
  final String? licenseNumber;
  final String? barAssociation;
  final String? lawFirm;
  final String? province;
  final List<PracticeArea> practiceAreas;

  factory ProfileValues.fromJson(Object? json) {
    final map = json as Map<String, dynamic>? ?? const {};
    return ProfileValues(
      bio: map['bio'] as String?,
      yearsOfExperience: (map['yearsOfExperience'] as num?)?.toInt(),
      licenseNumber: map['licenseNumber'] as String?,
      barAssociation: map['barAssociation'] as String?,
      lawFirm: map['lawFirm'] as String?,
      province: map['province'] as String?,
      practiceAreas: [
        for (final area in map['practiceAreas'] as List? ?? const [])
          PracticeArea.fromJson(area as Map<String, dynamic>),
      ],
    );
  }

  PracticeInfoInput toInput() => PracticeInfoInput(
    bio: bio,
    yearsOfExperience: yearsOfExperience,
    licenseNumber: licenseNumber,
    barAssociation: barAssociation,
    lawFirm: lawFirm,
    province: province,
    practiceAreaIds: [for (final area in practiceAreas) area.id],
  );

  // Refills a read-only form when an approved update changes the profile
  // without a status change.
  @override
  bool operator ==(Object other) =>
      other is ProfileValues && other.toInput() == toInput();

  @override
  int get hashCode => toInput().hashCode;
}

// An approved lawyer's latest profile update request, old → new
// (backend toCredentialUpdateResponse).
class CredentialUpdate {
  const CredentialUpdate({
    required this.id,
    required this.status,
    required this.previous,
    required this.proposed,
    this.supersededDocuments = const [],
    this.newDocuments = const [],
    this.supersededExperiences = const [],
    this.newExperiences = const [],
    this.reason,
    this.submittedAt,
    this.reviewedAt,
    this.hasChanges = true,
    this.missingRequirements = const [],
  });

  final int id;
  final CredentialUpdateStatus status;
  final ProfileValues previous;
  final ProfileValues proposed;
  // Draft/pending: the documents in effect it will replace. Approved: the
  // ones it replaced.
  final List<LawyerDocument> supersededDocuments;
  final List<LawyerDocument> newDocuments;
  // The same for education/work: an edit is one removed + one new entry.
  final List<LawyerExperience> supersededExperiences;
  final List<LawyerExperience> newExperiences;
  final String? reason;
  final DateTime? submittedAt;
  final DateTime? reviewedAt;
  // Only meaningful while draft/pending.
  final bool hasChanges;
  final List<ProfileRequirement> missingRequirements;

  bool get isDraft => status == CredentialUpdateStatus.draft;
  bool get isPending => status == CredentialUpdateStatus.pending;

  factory CredentialUpdate.fromJson(Map<String, dynamic> json) =>
      CredentialUpdate(
        id: (json['id'] as num).toInt(),
        status: CredentialUpdateStatus.parse(json['status']),
        previous: ProfileValues.fromJson(json['previous']),
        proposed: ProfileValues.fromJson(json['proposed']),
        supersededDocuments: _documents(json['supersededDocuments']),
        newDocuments: _documents(json['newDocuments']),
        supersededExperiences: _experiences(json['supersededExperiences']),
        newExperiences: _experiences(json['newExperiences']),
        reason: json['reason'] as String?,
        submittedAt: _date(json['submittedAt']),
        reviewedAt: _date(json['reviewedAt']),
        hasChanges: json['hasChanges'] as bool? ?? true,
        missingRequirements: ProfileRequirement.parseList(
          json['missingRequirements'],
        ),
      );
}

class MyPracticeProfile {
  const MyPracticeProfile({
    required this.slug,
    required this.verificationStatus,
    this.rejectionReason,
    this.submittedAt,
    this.bio,
    this.yearsOfExperience,
    this.licenseNumber,
    this.barAssociation,
    this.lawFirm,
    this.province,
    this.practiceAreas = const [],
    this.experiences = const [],
    this.documents = const [],
    this.previousDocuments = const [],
    this.missingRequirements = const [],
    this.credentialUpdate,
    this.permissions = const PracticePermissions(),
  });

  final String slug;
  final VerificationStatus verificationStatus;
  final String? rejectionReason;
  final DateTime? submittedAt;
  final String? bio;
  final int? yearsOfExperience;
  final String? licenseNumber;
  final String? barAssociation;
  final String? lawFirm;
  final String? province;
  final List<PracticeArea> practiceAreas;
  final List<LawyerExperience> experiences;
  final List<LawyerDocument> documents;
  final List<LawyerDocument> previousDocuments;
  final List<ProfileRequirement> missingRequirements;
  final CredentialUpdate? credentialUpdate;
  final PracticePermissions permissions;

  bool get isApproved => verificationStatus == VerificationStatus.approved;

  ProfileValues get values => ProfileValues(
    bio: bio,
    yearsOfExperience: yearsOfExperience,
    licenseNumber: licenseNumber,
    barAssociation: barAssociation,
    lawFirm: lawFirm,
    province: province,
    practiceAreas: practiceAreas,
  );

  List<LawyerDocument> documentsOf(LawyerDocumentType type) => [
    for (final document in documents)
      if (document.type == type) document,
  ];

  // The same profile with the checklist the backend answered a refused
  // submission with.
  MyPracticeProfile withMissing(List<ProfileRequirement> missing) =>
      MyPracticeProfile(
        slug: slug,
        verificationStatus: verificationStatus,
        rejectionReason: rejectionReason,
        submittedAt: submittedAt,
        bio: bio,
        yearsOfExperience: yearsOfExperience,
        licenseNumber: licenseNumber,
        barAssociation: barAssociation,
        lawFirm: lawFirm,
        province: province,
        practiceAreas: practiceAreas,
        experiences: experiences,
        documents: documents,
        previousDocuments: previousDocuments,
        missingRequirements: missing,
        credentialUpdate: credentialUpdate,
        permissions: permissions,
      );

  factory MyPracticeProfile.fromJson(Map<String, dynamic> json) {
    final update = json['credentialUpdate'];
    return MyPracticeProfile(
      slug: json['slug'] as String? ?? '',
      verificationStatus: VerificationStatus.parse(json['verificationStatus']),
      rejectionReason: json['rejectionReason'] as String?,
      submittedAt: _date(json['submittedAt']),
      bio: json['bio'] as String?,
      yearsOfExperience: (json['yearsOfExperience'] as num?)?.toInt(),
      licenseNumber: json['licenseNumber'] as String?,
      barAssociation: json['barAssociation'] as String?,
      lawFirm: json['lawFirm'] as String?,
      province: json['province'] as String?,
      practiceAreas: [
        for (final area in json['practiceAreas'] as List? ?? const [])
          PracticeArea.fromJson(area as Map<String, dynamic>),
      ],
      experiences: _experiences(json['experiences']),
      documents: _documents(json['documents']),
      previousDocuments: _documents(json['previousDocuments']),
      missingRequirements: ProfileRequirement.parseList(
        json['missingRequirements'],
      ),
      credentialUpdate: update is Map<String, dynamic>
          ? CredentialUpdate.fromJson(update)
          : null,
      permissions: PracticePermissions.fromJson(
        json['permissions'] as Map<String, dynamic>?,
      ),
    );
  }
}

// The practice profile's fields as sent: PATCH of the profile itself (before
// the first approval) or of the open update request (after it). null clears
// a field.
class PracticeInfoInput {
  const PracticeInfoInput({
    required this.bio,
    required this.yearsOfExperience,
    required this.licenseNumber,
    required this.barAssociation,
    required this.lawFirm,
    required this.province,
    required this.practiceAreaIds,
  });

  final String? bio;
  final int? yearsOfExperience;
  final String? licenseNumber;
  final String? barAssociation;
  final String? lawFirm;
  final String? province;
  final List<int> practiceAreaIds;

  Map<String, dynamic> toJson() => {
    'bio': bio,
    'yearsOfExperience': yearsOfExperience,
    'licenseNumber': licenseNumber,
    'barAssociation': barAssociation,
    'lawFirm': lawFirm,
    'province': province,
    'practiceAreaIds': practiceAreaIds,
  };

  // Practice areas compare as a set, as on the backend.
  @override
  bool operator ==(Object other) =>
      other is PracticeInfoInput &&
      other.bio == bio &&
      other.yearsOfExperience == yearsOfExperience &&
      other.licenseNumber == licenseNumber &&
      other.barAssociation == barAssociation &&
      other.lawFirm == lawFirm &&
      other.province == province &&
      other.practiceAreaIds.toSet().length == practiceAreaIds.toSet().length &&
      other.practiceAreaIds.toSet().containsAll(practiceAreaIds);

  @override
  int get hashCode => Object.hash(
    bio,
    yearsOfExperience,
    licenseNumber,
    barAssociation,
    lawFirm,
    province,
    Object.hashAllUnordered(practiceAreaIds.toSet()),
  );
}

// One education or work entry to add or edit. Dates are yyyy-MM-dd, an
// empty end date means "to the present".
class ExperienceInput {
  const ExperienceInput({
    required this.type,
    required this.title,
    required this.organization,
    this.address,
    this.fromDate,
    this.toDate,
  });

  final ExperienceType type;
  final String title;
  final String organization;
  final String? address;
  final String? fromDate;
  final String? toDate;

  Map<String, dynamic> toJson() => {
    'type': type.name,
    'title': title,
    'organization': organization,
    'address': type == ExperienceType.work ? address : null,
    'fromDate': fromDate,
    'toDate': toDate,
  };
}

// Mirrors needsWorkAddress in the backend's lawyer-verification.rules.ts:
// the workplace someone is still at needs its address.
bool needsWorkAddress(ExperienceType type, String? toDate) =>
    type == ExperienceType.work && (toDate == null || toDate.isEmpty);

List<LawyerDocument> _documents(Object? json) => [
  for (final item in json as List? ?? const [])
    LawyerDocument.fromJson(item as Map<String, dynamic>),
];

List<LawyerExperience> _experiences(Object? json) => [
  for (final item in json as List? ?? const [])
    LawyerExperience.fromJson(item as Map<String, dynamic>),
];

DateTime? _date(Object? value) =>
    value is String ? DateTime.tryParse(value)?.toLocal() : null;
