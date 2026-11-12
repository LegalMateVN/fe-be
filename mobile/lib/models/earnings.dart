// Mirrors frontend/types/earnings.ts (backend earnings.mapper.ts).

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
