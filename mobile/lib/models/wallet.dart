// The wallet's ledger (frontend/types/wallet.ts). The balances themselves
// are WalletSummary in account.dart, which the home and booking screens
// read too.

// Why money moved (backend wallet.enums.ts); `unknown` for a type added on
// the backend later, shown under a generic label.
enum WalletTransactionType {
  topup('topup'),
  consultationHold('consultation_hold'),
  consultationRefund('consultation_refund'),
  consultationRelease('consultation_release'),
  platformFee('platform_fee'),
  earningSettle('earning_settle'),
  withdrawalHold('withdrawal_hold'),
  withdrawalRefund('withdrawal_refund'),
  withdrawalPayout('withdrawal_payout'),
  accountDeletionRefund('account_deletion_refund'),
  adjustment('adjustment'),
  unknown('');

  const WalletTransactionType(this.value);

  final String value;

  static WalletTransactionType parse(Object? value) =>
      values.firstWhere((type) => type.value == value, orElse: () => unknown);
}

// One ledger row of GET /wallets/me/transactions.
class WalletTransaction {
  const WalletTransaction({
    required this.id,
    required this.type,
    required this.isCredit,
    required this.isPending,
    required this.amount,
    required this.balanceAfter,
    required this.createdAt,
    this.note,
  });

  final int id;
  final WalletTransactionType type;
  // Money in (credit) or out (debit).
  final bool isCredit;
  // Moved the pending bucket (a lawyer's earning in the dispute window)
  // instead of the available balance.
  final bool isPending;
  final int amount;
  // The bucket's balance right after this row.
  final int balanceAfter;
  final String? note;
  final DateTime createdAt;

  factory WalletTransaction.fromJson(Map<String, dynamic> json) =>
      WalletTransaction(
        id: (json['id'] as num).toInt(),
        type: WalletTransactionType.parse(json['type']),
        isCredit: json['direction'] == 'credit',
        isPending: json['bucket'] == 'pending',
        amount: (json['amount'] as num?)?.toInt() ?? 0,
        balanceAfter: (json['balanceAfter'] as num?)?.toInt() ?? 0,
        note: json['note'] as String?,
        createdAt: DateTime.parse(json['createdAt'] as String),
      );
}
