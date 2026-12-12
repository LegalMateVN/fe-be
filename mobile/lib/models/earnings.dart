// Mirrors frontend/types/earnings.ts (backend earnings.mapper.ts).

import 'consultation.dart' show SettlementStatus;

DateTime? _date(Object? value) =>
    value is String ? DateTime.tryParse(value) : null;

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

// GET /lawyer/earnings/summary: the lawyer's money, by where it is.
class EarningsSummary {
  EarningsSummary.fromJson(Map<String, dynamic> json)
    : available = _int(json['available']),
      pending = _int(json['pending']),
      nextSettleAt = _date(json['nextSettleAt']),
      totalEarned = _int(json['totalEarned']),
      totalFee = _int(json['totalFee']),
      completedCount = _int(json['completedCount']),
      upcomingEarning = _int(json['upcomingEarning']),
      upcomingCount = _int(json['upcomingCount']);

  // Theirs to withdraw now.
  final int available;
  // Released but still inside the dispute window.
  final int pending;
  // When the earliest of those arrives; null when none wait.
  final DateTime? nextSettleAt;
  final int totalEarned;
  final int totalFee;
  final int completedCount;
  // Held for consultations under way: not earned yet.
  final int upcomingEarning;
  final int upcomingCount;
}

// A row of GET /lawyer/earnings: what one consultation paid the lawyer and
// where that money sits now.
class EarningsRow {
  EarningsRow.fromJson(Map<String, dynamic> json)
    : consultationSlug = json['consultationSlug'] as String,
      serviceName = json['serviceName'] as String? ?? '',
      clientName = json['clientName'] as String?,
      startAt = _date(json['startAt']) ?? DateTime.now(),
      completedAt = _date(json['completedAt']),
      price = _int(json['price']),
      platformFeePercent = (json['platformFeePercent'] as num?) ?? 0,
      standardFeePercent = (json['standardFeePercent'] as num?) ?? 0,
      feePromotionName = json['feePromotionName'] as String?,
      platformFee = _int(json['platformFee']),
      lawyerEarning = _int(json['lawyerEarning']),
      settlementStatus = SettlementStatus.parse(json['settlementStatus']),
      settleAt = _date(json['settleAt']);

  final String consultationSlug;
  final String serviceName;
  final String? clientName;
  final DateTime startAt;
  final DateTime? completedAt;
  final int price;
  // Lower than standardFeePercent while the new-lawyer fee or a fee
  // programme ran (the programme's name then).
  final num platformFeePercent;
  final num standardFeePercent;
  final String? feePromotionName;
  final int platformFee;
  final int lawyerEarning;
  final SettlementStatus settlementStatus;
  // Only for a released earning: the day it becomes withdrawable.
  final DateTime? settleAt;
}

// The filters of the web's earnings page, by where the money sits; "all"
// keeps every state together, newest first.
enum EarningsTab {
  all(null),
  settled(SettlementStatus.settled),
  released(SettlementStatus.released),
  held(SettlementStatus.held),
  partiallyRefunded(SettlementStatus.partiallyRefunded);

  const EarningsTab(this.status);

  final SettlementStatus? status;
}
