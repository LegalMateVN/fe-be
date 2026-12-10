// Vouchers in the client's hands (accountant-voucher.md § B4 step 3, V2),
// as frontend/types/voucher.ts.

enum UserVoucherStatus {
  available('available'),
  used('used'),
  expired('expired');

  const UserVoucherStatus(this.value);

  final String value;
}

// One voucher in the "Ví voucher" (GET /vouchers).
class MyVoucher {
  const MyVoucher({
    required this.id,
    required this.status,
    required this.granted,
    required this.name,
    required this.description,
    required this.code,
    required this.percent,
    required this.discountValue,
    required this.maxDiscount,
    required this.minPrice,
    required this.appliesTo,
    required this.firstBookingOnly,
    required this.startsAt,
    required this.endsAt,
    required this.usedAt,
  });

  final int id;
  final UserVoucherStatus status;
  // Handed out by LegalMateVN; otherwise saved with its code.
  final bool granted;
  final String name;
  final String? description;
  final String? code;
  // discountValue is a percentage; otherwise VND.
  final bool percent;
  final int discountValue;
  final int? maxDiscount;
  final int minPrice;
  // 'all', 'scheduled' or 'instant'.
  final String appliesTo;
  final bool firstBookingOnly;
  final DateTime startsAt;
  final DateTime endsAt;
  final DateTime? usedAt;

  bool get usable => status == UserVoucherStatus.available;

  factory MyVoucher.fromJson(Map<String, dynamic> json) => MyVoucher(
    id: (json['id'] as num).toInt(),
    status: UserVoucherStatus.values.firstWhere(
      (value) => value.value == json['status'],
      orElse: () => UserVoucherStatus.expired,
    ),
    granted: json['source'] == 'granted',
    name: json['name'] as String? ?? '',
    description: json['description'] as String?,
    code: json['code'] as String?,
    percent: json['discountType'] == 'percent',
    discountValue: (json['discountValue'] as num).toInt(),
    maxDiscount: (json['maxDiscount'] as num?)?.toInt(),
    minPrice: (json['minPrice'] as num?)?.toInt() ?? 0,
    appliesTo: json['appliesTo'] as String? ?? 'all',
    firstBookingOnly: json['firstBookingOnly'] == true,
    startsAt: DateTime.parse(json['startsAt'] as String),
    endsAt: DateTime.parse(json['endsAt'] as String),
    usedAt: DateTime.tryParse('${json['usedAt'] ?? ''}'),
  );
}
