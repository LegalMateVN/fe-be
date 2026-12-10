// Hoàng: fake backend responses and JSON builders for the lawyer area (steps 8a-8d).
//
// Shared helpers (FakeBackend, userJson, lawyerJson...) stay in fakes.dart;
// each workstream keeps its own here so two branches never edit the same
// file (mobile-app.md §11.2). Import this file next to fakes.dart.
library;

export 'fakes.dart';

import 'dart:typed_data';

import 'package:legalmate/services/device_input_service.dart';

import 'fakes.dart';

String _iso(DateTime local) => local.toUtc().toIso8601String();

// GET /lawyers/me, as much as the lawyer area reads.
Map<String, dynamic> myLawyerJson({
  String status = 'online',
  String verificationStatus = 'approved',
}) => {
  'slug': 'lawyer-a',
  'verificationStatus': verificationStatus,
  'availabilityStatus': status,
  'rejectionReason': null,
};

// A row of GET /lawyer/consultations (backend toLawyerConsultation).
Map<String, dynamic> lawyerConsultationJson({
  String slug = 'c-1',
  String mode = 'scheduled',
  String channel = 'chat',
  String status = 'requested',
  String settlementStatus = 'held',
  DateTime? startAt,
  DateTime? respondBy,
  int durationMinutes = 30,
  String? clientName = 'Tran Thi B',
  bool? canRespond,
  bool? canCancel,
  bool? canSubmitSummary,
  String? cancelledBy,
  String? cancelReason,
  DateTime? settleAt,
}) {
  final start = startAt ?? DateTime(2026, 11, 20, 9);
  return {
    'slug': slug,
    'conversationSlug': 'room-1',
    'mode': mode,
    'channel': channel,
    'status': status,
    'settlementStatus': settlementStatus,
    'startAt': _iso(start),
    'endAt': _iso(start.add(Duration(minutes: durationMinutes))),
    'respondBy': _iso(respondBy ?? start.subtract(const Duration(hours: 2))),
    'serviceName': 'Quick criminal question',
    'price': 300000,
    'problemDescription': 'A land dispute with my neighbour.',
    'cancelledBy': cancelledBy,
    'cancelReason': cancelReason,
    'outcome': null,
    'completedAt': null,
    'createdAt': _iso(DateTime(2026, 11, 11, 8)),
    'client': {'name': clientName, 'avatarUrl': null},
    'platformFeePercent': 10,
    'standardFeePercent': 10,
    'platformFee': 30000,
    'lawyerEarning': 270000,
    'settleAt': settleAt == null ? null : _iso(settleAt),
    'actions': {
      'canRespond': canRespond ?? status == 'requested',
      'canCancel': canCancel ?? status == 'confirmed',
      'cancelDeadline': (canCancel ?? status == 'confirmed')
          ? _iso(start.subtract(const Duration(hours: 2)))
          : null,
      'canSubmitSummary': canSubmitSummary ?? status == 'in_progress',
    },
  };
}

// GET /lawyer/consultations/:slug: a row plus the review and dispute.
Map<String, dynamic> lawyerConsultationDetailJson(
  Map<String, dynamic> row, {
  Map<String, dynamic>? review,
  Map<String, dynamic>? dispute,
}) => {...row, 'review': review, 'dispute': dispute};

// GET /lawyer/earnings/summary.
Map<String, dynamic> earningsSummaryJson({
  int available = 1250000,
  int pending = 270000,
  DateTime? nextSettleAt,
  int upcomingCount = 0,
  int upcomingEarning = 0,
}) => {
  'available': available,
  'pending': pending,
  'nextSettleAt': nextSettleAt == null ? null : _iso(nextSettleAt),
  'totalEarned': 5000000,
  'totalFee': 500000,
  'completedCount': 12,
  'upcomingEarning': upcomingEarning,
  'upcomingCount': upcomingCount,
};

// A row of GET /lawyer/earnings (backend toEarningsRow).
Map<String, dynamic> earningsRowJson({
  String slug = 'c-1',
  String settlementStatus = 'settled',
  String? clientName = 'Tran Thi B',
  DateTime? settleAt,
  // 7 = hired while the new-lawyer fee ran (accountant-voucher.md § B8 L1).
  num feePercent = 10,
}) => {
  'consultationSlug': slug,
  'serviceName': 'Quick criminal question',
  'clientName': clientName,
  'startAt': _iso(DateTime(2026, 11, 10, 9)),
  'completedAt': _iso(DateTime(2026, 11, 10, 9, 30)),
  'price': 300000,
  'platformFeePercent': feePercent,
  'standardFeePercent': 10,
  'platformFee': (300000 * feePercent / 100).round(),
  'lawyerEarning': 300000 - (300000 * feePercent / 100).round(),
  'settlementStatus': settlementStatus,
  'settleAt': settleAt == null ? null : _iso(settleAt),
};

// Answers GET /lawyer/consultations by its tab (and mode=instant for the
// incoming-request dialog) from what the test sets.
class LawyerConsultationsStub {
  LawyerConsultationsStub(FakeBackend backend) {
    backend.on('GET /lawyer/consultations', (request) {
      final query = request.queryParameters;
      final rows = query['mode'] == 'instant'
          ? instant
          : switch (query['tab']) {
              'upcoming' => upcoming,
              'in_progress' => inProgress,
              'awaiting_summary' => awaitingSummary,
              'past' => past,
              _ => requests,
            };
      return pagedResponse(rows);
    });
  }

  var requests = <Map<String, dynamic>>[];
  var upcoming = <Map<String, dynamic>>[];
  var inProgress = <Map<String, dynamic>>[];
  var awaitingSummary = <Map<String, dynamic>>[];
  var past = <Map<String, dynamic>>[];
  // What the incoming-request dialog polls for.
  var instant = <Map<String, dynamic>>[];
}

// One of GET /lawyers/me/services' services.
Map<String, dynamic> myServiceJson({
  int id = 1,
  String name = 'Land title check',
  int price = 280000,
  int durationMinutes = 30,
  bool allowsCall = false,
  bool allowScheduled = true,
  bool allowInstant = true,
  bool isActive = true,
  String? description = 'Documents and boundaries.',
  Map<String, dynamic>? practiceArea,
}) => {
  'id': id,
  'name': name,
  'description': description,
  'allowsCall': allowsCall,
  'durationMinutes': durationMinutes,
  'price': price,
  'allowScheduled': allowScheduled,
  'allowInstant': allowInstant,
  'practiceArea': practiceArea ?? areaJson(4, 'Đất đai', 'dat-dai'),
  'isActive': isActive,
  'createdAt': '2026-11-01T00:00:00.000Z',
};

// GET /lawyers/me/services (and what every change answers).
Map<String, dynamic> myServicesJson({
  List<Map<String, dynamic>>? services,
  List<Map<String, dynamic>>? areas,
  bool isListed = true,
}) => {
  'services': services ?? [myServiceJson()],
  'practiceAreas':
      areas ??
      [areaJson(4, 'Đất đai', 'dat-dai'), areaJson(1, 'Dân sự', 'dan-su')],
  'rules': {
    'slotStepMinutes': 30,
    'minServicePrice': 50000,
    'maxServicePrice': 10000000,
    'platformFeePercent': 10,
  },
  'isListed': isListed,
};

// One window of GET /lawyers/me/availabilities (local times in).
Map<String, dynamic> windowJson({
  required int id,
  required DateTime start,
  required DateTime end,
  List<Map<String, dynamic>> booked = const [],
}) => {'id': id, 'startAt': _iso(start), 'endAt': _iso(end), 'booked': booked};

Map<String, dynamic> windowBookingJson({
  required DateTime start,
  String slug = 'b-1',
  String status = 'confirmed',
  bool withdrawable = true,
}) => {
  'slug': slug,
  'status': status,
  'startAt': _iso(start),
  'endAt': _iso(start.add(const Duration(minutes: 30))),
  'withdrawable': withdrawable,
};

// GET /lawyers/me/availabilities (and what every change answers).
Map<String, dynamic> myAvailabilityJson({
  List<Map<String, dynamic>> windows = const [],
  bool isListed = true,
  int horizonDays = 14,
}) => {
  'windows': windows,
  'rules': {'slotStepMinutes': 30, 'scheduleHorizonDays': horizonDays},
  'isListed': isListed,
};

// ---- Practice profile (step 8c) ----

Map<String, dynamic> lawyerDocumentJson({
  int id = 11,
  String type = 'license',
  String fileName = 'chung-chi.pdf',
  String mimeType = 'application/pdf',
  int size = 204800,
  String? supersededAt,
}) => {
  'id': id,
  'type': type,
  'fileName': fileName,
  'mimeType': mimeType,
  'size': size,
  'createdAt': '2026-11-01T03:00:00.000Z',
  'supersededAt': ?supersededAt,
};

Map<String, dynamic> experienceJson({
  int id = 21,
  String type = 'work',
  String title = 'Partner',
  String organization = 'Nam Law Firm',
  String? address = '12 Le Loi, District 1, HCMC',
  String? fromDate = '2018-03-01',
  String? toDate,
}) => {
  'id': id,
  'type': type,
  'title': title,
  'organization': organization,
  'address': address,
  'fromDate': fromDate,
  'toDate': toDate,
};

// The permissions the backend works out for each review status
// (lawyer-verification.rules.ts).
Map<String, bool> practicePermissionsJson(
  String status, {
  bool canRequestCredentialUpdate = true,
}) {
  final open = status == 'draft' || status == 'rejected';
  return {
    'canEditProfile': open,
    'canManageDocuments': open,
    'canManageExperiences': open,
    'canSubmitForReview': open,
    'canRequestCredentialUpdate':
        status == 'approved' && canRequestCredentialUpdate,
  };
}

// GET /lawyers/me in full, as the practice page reads it (a superset of
// myLawyerJson, so the overview reads it too).
Map<String, dynamic> practiceProfileJson({
  String verificationStatus = 'draft',
  String? rejectionReason,
  String? bio = 'Ten years of land and family cases.',
  int? yearsOfExperience = 10,
  String? licenseNumber = '12345/TP/LS-CCHN',
  String? barAssociation = 'Ho Chi Minh City Bar',
  List<Map<String, dynamic>>? practiceAreas,
  List<Map<String, dynamic>>? experiences,
  List<Map<String, dynamic>>? documents,
  List<Map<String, dynamic>> previousDocuments = const [],
  List<String> missingRequirements = const [],
  Map<String, dynamic>? credentialUpdate,
  bool canRequestCredentialUpdate = true,
}) => {
  'id': 7,
  'slug': 'lawyer-a',
  'verificationStatus': verificationStatus,
  'rejectionReason': rejectionReason,
  'submittedAt': verificationStatus == 'pending'
      ? '2026-11-15T02:00:00.000Z'
      : null,
  'approvedAt': null,
  'bio': bio,
  'yearsOfExperience': yearsOfExperience,
  'licenseNumber': licenseNumber,
  'barAssociation': barAssociation,
  'lawFirm': 'Nam Law Firm',
  'province': 'Ho Chi Minh City',
  'availabilityStatus': 'online',
  'practiceAreas': practiceAreas ?? [areaJson(1, 'Land law', 'land')],
  'experiences': experiences ?? [experienceJson()],
  'documents':
      documents ??
      [
        lawyerDocumentJson(),
        lawyerDocumentJson(
          id: 12,
          type: 'bar_card',
          fileName: 'the-luat-su.jpg',
          mimeType: 'image/jpeg',
        ),
      ],
  'previousDocuments': previousDocuments,
  'missingRequirements': missingRequirements,
  'credentialUpdate': credentialUpdate,
  'permissions': practicePermissionsJson(
    verificationStatus,
    canRequestCredentialUpdate:
        canRequestCredentialUpdate &&
        (credentialUpdate == null ||
            !const {'draft', 'pending'}.contains(credentialUpdate['status'])),
  ),
};

// The practice profile's own fields, as an update request carries them;
// the defaults match practiceProfileJson.
Map<String, dynamic> profileValuesJson({
  String? licenseNumber = '12345/TP/LS-CCHN',
  String? barAssociation = 'Ho Chi Minh City Bar',
  int? yearsOfExperience = 10,
}) => {
  'bio': 'Ten years of land and family cases.',
  'yearsOfExperience': yearsOfExperience,
  'licenseNumber': licenseNumber,
  'barAssociation': barAssociation,
  'lawFirm': 'Nam Law Firm',
  'province': 'Ho Chi Minh City',
  'practiceAreas': [areaJson(1, 'Land law', 'land')],
};

Map<String, dynamic> credentialUpdateJson({
  String status = 'draft',
  String? licenseNumber = '12345/TP/LS-CCHN',
  String? barAssociation = 'Ho Chi Minh City Bar',
  int? yearsOfExperience = 10,
  List<Map<String, dynamic>> supersededDocuments = const [],
  List<Map<String, dynamic>> newDocuments = const [],
  List<Map<String, dynamic>> supersededExperiences = const [],
  List<Map<String, dynamic>> newExperiences = const [],
  bool hasChanges = false,
  List<String> missingRequirements = const [],
  String? reason,
}) => {
  'id': 31,
  'status': status,
  'previous': profileValuesJson(),
  'proposed': profileValuesJson(
    licenseNumber: licenseNumber,
    barAssociation: barAssociation,
    yearsOfExperience: yearsOfExperience,
  ),
  'supersededDocuments': supersededDocuments,
  'newDocuments': newDocuments,
  'supersededExperiences': supersededExperiences,
  'newExperiences': newExperiences,
  'reason': reason,
  'submittedAt': '2026-11-15T02:00:00.000Z',
  'reviewedAt': status == 'approved' || status == 'rejected'
      ? '2026-11-16T02:00:00.000Z'
      : null,
  'hasChanges': hasChanges,
  'missingRequirements': missingRequirements,
};

// GET /lawyers/me/preview: the public page and whether clients find it.
Map<String, dynamic> lawyerPreviewJson({bool isListed = false}) => {
  ...lawyerJson(),
  'barAssociation': 'Ho Chi Minh City Bar',
  'isAcceptingRequests': true,
  'memberSince': '2026-10-01T00:00:00.000Z',
  'experiences': [experienceJson()],
  'services': const [],
  'ratingBreakdown': {'1': 0, '2': 0, '3': 0, '4': 0, '5': 0},
  'isListed': isListed,
};

// Hands the practice page a file instead of the phone's picker.
class FakeDocumentPicker implements AttachmentPicker {
  FakeDocumentPicker({this.documents = const [], this.photo});

  List<PickedFile> documents;
  PickedFile? photo;
  List<String>? askedExtensions;

  @override
  Future<List<PickedFile>> pickDocuments({
    List<String> extensions = assistantDocumentExtensions,
  }) async {
    askedExtensions = extensions;
    return documents;
  }

  @override
  Future<List<PickedFile>> pickImages() async => [?photo];

  @override
  Future<PickedFile?> takePhoto() async => photo;
}

PickedFile documentFile(String name, [int size = 4]) =>
    (name: name, bytes: Uint8List(size));
