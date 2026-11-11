// Hoàng: fake backend responses and JSON builders for booking and the client's consultations (steps 4a-4b).
//
// Shared helpers (FakeBackend, userJson, lawyerJson...) stay in fakes.dart;
// each workstream keeps its own here so two branches never edit the same
// file (mobile-app.md §11.2). Import this file next to fakes.dart.
library;

export 'fakes.dart';

import 'fakes.dart';

// Times are given as local DateTimes and sent in UTC, as the backend does.

String iso(DateTime local) => local.toUtc().toIso8601String();

Map<String, dynamic> serviceJson({
  int id = 10,
  String name = 'Quick criminal question',
  bool allowsCall = false,
  int durationMinutes = 30,
  int price = 300000,
  bool allowScheduled = true,
  bool allowInstant = true,
}) => {
  'id': id,
  'name': name,
  'description': null,
  'allowsCall': allowsCall,
  'durationMinutes': durationMinutes,
  'price': price,
  'allowScheduled': allowScheduled,
  'allowInstant': allowInstant,
  'practiceArea': areaJson(2, 'Criminal law', 'hinh-su'),
};

// GET /lawyers/:slug.
Map<String, dynamic> profileJson({
  String slug = 'lawyer-a',
  String status = 'offline',
  bool acceptingRequests = true,
  List<Map<String, dynamic>>? services,
}) => {
  ...lawyerJson(slug: slug, status: status),
  'isAcceptingRequests': acceptingRequests,
  'memberSince': '2025-01-01T00:00:00.000Z',
  'experiences': const [],
  'services': services ?? [serviceJson()],
  'ratingBreakdown': {'1': 0, '2': 0, '3': 0, '4': 2, '5': 10},
};

Map<String, dynamic> rulesJson({
  int slotStepMinutes = 30,
  int scheduleHorizonDays = 7,
  int instantResponseSeconds = 90,
}) => {
  'slotStepMinutes': slotStepMinutes,
  'scheduleHorizonDays': scheduleHorizonDays,
  'requestResponseHours': 24,
  'instantResponseSeconds': instantResponseSeconds,
  'cancelCutoffMinutes': 120,
};

// GET /lawyers/:slug/availability.
Map<String, dynamic> availabilityJson({
  List<(DateTime, DateTime)> windows = const [],
  List<(DateTime, DateTime)> busy = const [],
  Map<String, dynamic>? rules,
}) {
  List<Map<String, String>> ranges(List<(DateTime, DateTime)> list) => [
    for (final (start, end) in list) {'startAt': iso(start), 'endAt': iso(end)},
  ];
  return {
    'from': iso(DateTime(2026, 11, 1)),
    'to': iso(DateTime(2026, 11, 30)),
    'windows': ranges(windows),
    'busy': ranges(busy),
    'rules': rules ?? rulesJson(),
  };
}

// A row of GET /consultations, and what booking answers.
Map<String, dynamic> consultationJson({
  String slug = 'c-1',
  String mode = 'scheduled',
  String channel = 'chat',
  String status = 'requested',
  DateTime? startAt,
  DateTime? respondBy,
  int durationMinutes = 30,
  bool canCancel = true,
  String? cancelledBy,
}) {
  final start = startAt ?? DateTime(2026, 11, 20, 9);
  final instant = mode == 'instant';
  return {
    'slug': slug,
    'conversationSlug': 'room-1',
    'mode': mode,
    'channel': channel,
    'status': status,
    'settlementStatus': 'held',
    'startAt': iso(start),
    'endAt': iso(start.add(Duration(minutes: durationMinutes))),
    'respondBy': iso(respondBy ?? start.subtract(const Duration(hours: 2))),
    'serviceName': 'Quick criminal question',
    'price': 300000,
    'problemDescription': 'A land dispute with my neighbour.',
    'cancelledBy': cancelledBy,
    'cancelReason': null,
    'outcome': null,
    'completedAt': null,
    'createdAt': iso(DateTime(2026, 11, 11, 8)),
    'lawyer': {'slug': 'lawyer-a', 'name': 'Le Hoang Nam', 'avatarUrl': null},
    'actions': {
      'canCancel': canCancel,
      // An instant request can be withdrawn until accepted, no deadline.
      'cancelDeadline': canCancel && !instant
          ? iso(start.subtract(const Duration(hours: 2)))
          : null,
    },
  };
}

// GET /consultations/:slug: a row plus what the client can still do.
Map<String, dynamic> consultationDetailJson(Map<String, dynamic> row) => {
  ...row,
  'review': null,
  'canReview': false,
  'rebook': null,
  'reports': const [],
  'canReport': false,
  'canDispute': false,
  'disputeDeadline': null,
};
