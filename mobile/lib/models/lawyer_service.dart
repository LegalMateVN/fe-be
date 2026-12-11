// The lawyer's own services, as frontend/types/lawyer.ts MyLawyerService /
// MyServicesResponse (backend GET /lawyers/me/services).

import 'lawyer.dart';
import 'practice_area.dart';

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

// One of the lawyer's services: the public shape plus whether it takes
// bookings.
class MyLawyerService extends LawyerService {
  const MyLawyerService({
    required super.id,
    required super.name,
    required super.allowsCall,
    required super.durationMinutes,
    required super.price,
    required super.allowScheduled,
    required super.allowInstant,
    required super.practiceArea,
    required this.isActive,
    super.description,
  });

  final bool isActive;

  factory MyLawyerService.fromJson(Map<String, dynamic> json) {
    final service = LawyerService.fromJson(json);
    return MyLawyerService(
      id: service.id,
      name: service.name,
      description: service.description,
      allowsCall: service.allowsCall,
      durationMinutes: service.durationMinutes,
      price: service.price,
      allowScheduled: service.allowScheduled,
      allowInstant: service.allowInstant,
      practiceArea: service.practiceArea,
      isActive: json['isActive'] as bool? ?? true,
    );
  }
}

// The lower fee a new lawyer is charged for their first days
// (accountant-voucher.md § B8 L1), while it runs.
class NewLawyerFee {
  const NewLawyerFee({
    required this.percent,
    required this.standardPercent,
    required this.endsAt,
  });

  final num percent;
  final num standardPercent;
  final DateTime endsAt;

  static NewLawyerFee? fromJson(Object? json) {
    if (json is! Map<String, dynamic>) return null;
    final endsAt = DateTime.tryParse('${json['endsAt'] ?? ''}');
    if (endsAt == null) return null;
    return NewLawyerFee(
      percent: (json['percent'] as num?) ?? 0,
      standardPercent: (json['standardPercent'] as num?) ?? 0,
      endsAt: endsAt,
    );
  }
}

// A fee programme the lawyer is in (accountant-voucher.md § B8 L2) that
// lowers their fee now.
class FeePromotionOffer {
  const FeePromotionOffer({
    required this.id,
    required this.name,
    required this.percent,
    required this.endsAt,
    this.maxConsultations,
    this.remaining,
  });

  final int id;
  final String name;
  final num percent;
  final DateTime endsAt;
  // The lawyer's limit at this fee and what is left; null = no limit.
  final int? maxConsultations;
  final int? remaining;

  static FeePromotionOffer? fromJson(Object? json) {
    if (json is! Map<String, dynamic>) return null;
    final endsAt = DateTime.tryParse('${json['endsAt'] ?? ''}');
    if (endsAt == null) return null;
    return FeePromotionOffer(
      id: (json['id'] as num?)?.toInt() ?? 0,
      name: json['name'] as String? ?? '',
      percent: (json['percent'] as num?) ?? 0,
      endsAt: endsAt,
      maxConsultations: (json['maxConsultations'] as num?)?.toInt(),
      remaining: (json['remaining'] as num?)?.toInt(),
    );
  }

  static List<FeePromotionOffer> listFromJson(Object? json) => [
    if (json is List)
      for (final item in json) ?FeePromotionOffer.fromJson(item),
  ];
}

// GET /lawyers/me/fee: what a client hiring the lawyer now is charged —
// the lowest of the standard fee, the new-lawyer fee and the programmes.
class MyLawyerFee {
  const MyLawyerFee({
    required this.platformFeePercent,
    this.newLawyerFee,
    this.feePromotions = const [],
  });

  final num platformFeePercent;
  final NewLawyerFee? newLawyerFee;
  // Lowest first.
  final List<FeePromotionOffer> feePromotions;

  factory MyLawyerFee.fromJson(Map<String, dynamic> json) => MyLawyerFee(
    platformFeePercent: (json['platformFeePercent'] as num?) ?? 0,
    newLawyerFee: NewLawyerFee.fromJson(json['newLawyerFee']),
    feePromotions: FeePromotionOffer.listFromJson(json['feePromotions']),
  );
}

// The platform limits the services form explains and checks.
class ServiceRules {
  const ServiceRules({
    required this.slotStepMinutes,
    required this.minServicePrice,
    required this.maxServicePrice,
    required this.platformFeePercent,
    this.newLawyerFee,
    this.feePromotions = const [],
  });

  final int slotStepMinutes;
  final int minServicePrice;
  final int maxServicePrice;
  final num platformFeePercent;
  // The new-lawyer fee while it runs, else null.
  final NewLawyerFee? newLawyerFee;
  // Fee programmes that lower it now, lowest first.
  final List<FeePromotionOffer> feePromotions;

  // Must match MAX_SERVICE_DURATION_MINUTES in the backend's
  // lawyer-schedule.rules.ts.
  static const maxDurationMinutes = 240;

  // The durations on offer: every step up to the maximum, plus `current`
  // when an admin changed the step after the service was made.
  List<int> durations({int? current}) {
    final step = slotStepMinutes <= 0 ? 30 : slotStepMinutes;
    final list = [
      for (var minutes = step; minutes <= maxDurationMinutes; minutes += step)
        minutes,
    ];
    if (current != null && !list.contains(current)) list.add(current);
    return list;
  }

  // What the lawyer keeps of a price after the platform fee, as
  // lawyerEarning on the web. Indicative: the split is fixed per booking.
  int earning(int price, [num? feePercent]) =>
      price - (price * (feePercent ?? platformFeePercent) / 100).round();

  bool priceInRange(int price) =>
      price >= minServicePrice && price <= maxServicePrice;

  factory ServiceRules.fromJson(Map<String, dynamic> json) => ServiceRules(
    slotStepMinutes: _int(json['slotStepMinutes']),
    minServicePrice: _int(json['minServicePrice']),
    maxServicePrice: _int(json['maxServicePrice']),
    platformFeePercent: (json['platformFeePercent'] as num?) ?? 0,
    newLawyerFee: NewLawyerFee.fromJson(json['newLawyerFee']),
    feePromotions: FeePromotionOffer.listFromJson(json['feePromotions']),
  );
}

// GET /lawyers/me/services, and what every change answers.
class MyServices {
  const MyServices({
    required this.services,
    required this.practiceAreas,
    required this.rules,
    required this.isListed,
  });

  final List<MyLawyerService> services;
  // A service must belong to one of the profile's practice areas.
  final List<PracticeArea> practiceAreas;
  final ServiceRules rules;
  // Clients only see services once the profile is approved.
  final bool isListed;

  bool get canAdd => practiceAreas.isNotEmpty;

  MyLawyerService? byId(int id) =>
      services.where((service) => service.id == id).firstOrNull;

  factory MyServices.fromJson(Map<String, dynamic> json) => MyServices(
    services: [
      for (final service in json['services'] as List? ?? const [])
        MyLawyerService.fromJson(service as Map<String, dynamic>),
    ],
    practiceAreas: [
      for (final area in json['practiceAreas'] as List? ?? const [])
        PracticeArea.fromJson(area as Map<String, dynamic>),
    ],
    rules: ServiceRules.fromJson(
      json['rules'] as Map<String, dynamic>? ?? const {},
    ),
    isListed: json['isListed'] as bool? ?? false,
  );
}

// What POST / PATCH /lawyers/me/services send.
class LawyerServiceInput {
  const LawyerServiceInput({
    required this.practiceAreaId,
    required this.name,
    required this.allowsCall,
    required this.durationMinutes,
    required this.price,
    required this.allowScheduled,
    required this.allowInstant,
    this.description,
  });

  final int practiceAreaId;
  final String name;
  final String? description;
  final bool allowsCall;
  final int durationMinutes;
  final int price;
  final bool allowScheduled;
  final bool allowInstant;

  Map<String, dynamic> toJson() => {
    'practiceAreaId': practiceAreaId,
    'name': name,
    'description': description,
    'allowsCall': allowsCall,
    'durationMinutes': durationMinutes,
    'price': price,
    'allowScheduled': allowScheduled,
    'allowInstant': allowInstant,
  };
}
