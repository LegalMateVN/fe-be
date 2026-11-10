// Small read models behind the account and home screens.

// GET /wallets/me (VND).
class WalletSummary {
  const WalletSummary({required this.balance, required this.pendingBalance});

  final int balance;
  // Held for withdrawals waiting to be paid out.
  final int pendingBalance;

  factory WalletSummary.fromJson(Map<String, dynamic> json) => WalletSummary(
    balance: (json['balance'] as num?)?.toInt() ?? 0,
    pendingBalance: (json['pendingBalance'] as num?)?.toInt() ?? 0,
  );
}

enum VerificationStatus {
  draft,
  pending,
  approved,
  rejected;

  static VerificationStatus parse(Object? value) => switch (value) {
    'pending' => pending,
    'approved' => approved,
    'rejected' => rejected,
    _ => draft,
  };
}

// The part of GET /lawyers/me the lawyer's overview shows.
class MyLawyerOverview {
  const MyLawyerOverview({
    required this.slug,
    required this.verificationStatus,
    required this.availableNow,
    this.rejectionReason,
  });

  final String slug;
  final VerificationStatus verificationStatus;
  // The stored "available for instant consultations" switch.
  final bool availableNow;
  final String? rejectionReason;

  factory MyLawyerOverview.fromJson(Map<String, dynamic> json) =>
      MyLawyerOverview(
        slug: json['slug'] as String? ?? '',
        verificationStatus: VerificationStatus.parse(
          json['verificationStatus'],
        ),
        availableNow: json['availabilityStatus'] == 'available_now',
        rejectionReason: json['rejectionReason'] as String?,
      );
}
