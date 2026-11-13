// Hoàng: fake backend responses and JSON builders for the lawyer area (steps 8a-8d).
//
// Shared helpers (FakeBackend, userJson, lawyerJson...) stay in fakes.dart;
// each workstream keeps its own here so two branches never edit the same
// file (mobile-app.md §11.2). Import this file next to fakes.dart.
library;

export 'fakes.dart';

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
              'past' => past,
              _ => requests,
            };
      return pagedResponse(rows);
    });
  }

  var requests = <Map<String, dynamic>>[];
  var upcoming = <Map<String, dynamic>>[];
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
