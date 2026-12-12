// Bank accounts and withdrawals (frontend/types/withdrawal.ts).

class BankAccount {
  const BankAccount({
    required this.id,
    required this.bankCode,
    required this.bankName,
    required this.accountNumber,
    required this.accountHolderName,
    required this.isDefault,
  });

  final int id;
  // Ours (utils/banks.dart), mapped to a Napas BIN by the backend.
  final String bankCode;
  final String bankName;
  final String accountNumber;
  final String accountHolderName;
  // Preselected on the withdrawal form; at most one per owner.
  final bool isDefault;

  factory BankAccount.fromJson(Map<String, dynamic> json) => BankAccount(
    id: (json['id'] as num).toInt(),
    bankCode: json['bankCode'] as String? ?? '',
    bankName: json['bankName'] as String? ?? '',
    accountNumber: json['accountNumber'] as String? ?? '',
    accountHolderName: json['accountHolderName'] as String? ?? '',
    isDefault: json['isDefault'] as bool? ?? false,
  );
}

// `processing`: the payout is out at PayOS, the money still held.
enum WithdrawalStatus {
  pending,
  processing,
  paid,
  rejected,
  cancelled;

  static WithdrawalStatus parse(Object? value) =>
      values.where((status) => status.name == value).firstOrNull ?? pending;
}

class Withdrawal {
  const Withdrawal({
    required this.id,
    required this.code,
    required this.amount,
    required this.bankCode,
    required this.bankName,
    required this.accountNumber,
    required this.status,
    required this.createdAt,
    this.payoutReference,
    this.adminNote,
  });

  final int id;
  // LMW<id>: the same code is the transfer note in the owner's bank SMS
  // (accountant-voucher.md § A4.3).
  final String code;
  final int amount;
  // The bank details as they were when asked (bankSnapshot): editing or
  // removing the account later never changes a past request.
  final String bankCode;
  final String bankName;
  final String accountNumber;
  final WithdrawalStatus status;
  final String? payoutReference;
  // Why it was refused, or the admin's note on the transfer.
  final String? adminNote;
  final DateTime createdAt;

  factory Withdrawal.fromJson(Map<String, dynamic> json) {
    final bank = (json['bankSnapshot'] as Map?)?.cast<String, dynamic>() ?? {};
    final id = (json['id'] as num).toInt();
    return Withdrawal(
      id: id,
      // Older backends do not send it; the code is the id either way.
      code: json['code'] as String? ?? 'LMW$id',
      amount: (json['amount'] as num?)?.toInt() ?? 0,
      bankCode: bank['bankCode'] as String? ?? '',
      bankName: bank['bankName'] as String? ?? '',
      accountNumber: bank['accountNumber'] as String? ?? '',
      status: WithdrawalStatus.parse(json['status']),
      payoutReference: json['payoutReference'] as String?,
      adminNote: json['adminNote'] as String?,
      createdAt: DateTime.parse(json['createdAt'] as String),
    );
  }
}

// GET /wallets/me/withdrawals/options.
class WithdrawalOptions {
  const WithdrawalOptions({
    required this.minAmount,
    required this.dailyLimit,
    required this.remainingToday,
    required this.availableBalance,
  });

  final int minAmount;
  final int dailyLimit;
  final int remainingToday;
  final int availableBalance;

  // The most one request can ask for right now.
  int get maxAmount =>
      availableBalance < remainingToday ? availableBalance : remainingToday;

  factory WithdrawalOptions.fromJson(Map<String, dynamic> json) =>
      WithdrawalOptions(
        minAmount: (json['minAmount'] as num?)?.toInt() ?? 0,
        dailyLimit: (json['dailyLimit'] as num?)?.toInt() ?? 0,
        remainingToday: (json['remainingToday'] as num?)?.toInt() ?? 0,
        availableBalance: (json['availableBalance'] as num?)?.toInt() ?? 0,
      );
}

// POST /wallets/me/withdrawals/code: where the code went (masked) and until
// when it works.
class WithdrawalCodeSent {
  const WithdrawalCodeSent({required this.sentTo, required this.expiresAt});

  final String sentTo;
  final DateTime expiresAt;

  factory WithdrawalCodeSent.fromJson(Map<String, dynamic> json) =>
      WithdrawalCodeSent(
        sentTo: json['sentTo'] as String? ?? '',
        expiresAt: DateTime.parse(json['expiresAt'] as String),
      );
}
