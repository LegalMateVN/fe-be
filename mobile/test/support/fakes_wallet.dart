// Hùng: fake backend responses and JSON builders for the wallet (step 5).
//
// Shared helpers (FakeBackend, userJson, lawyerJson...) stay in fakes.dart;
// each workstream keeps its own here so two branches never edit the same
// file (mobile-app.md §11.2). Import this file next to fakes.dart.
library;

import 'package:legalmate/services/payment_browser.dart';

export 'fakes.dart';

const _created = '2026-11-10T08:30:00.000Z';

Map<String, dynamic> walletJson({int balance = 0, int pending = 0}) => {
  'balance': balance,
  'pendingBalance': pending,
};

Map<String, dynamic> transactionJson({
  int id = 1,
  String type = 'topup',
  String direction = 'credit',
  String bucket = 'available',
  int amount = 200000,
  int balanceAfter = 200000,
  String? note,
}) => {
  'id': id,
  'type': type,
  'direction': direction,
  'bucket': bucket,
  'amount': amount,
  'balanceAfter': balanceAfter,
  'refType': null,
  'refId': null,
  'note': note,
  'createdAt': _created,
};

Map<String, dynamic> topupOptionsJson({
  bool payos = true,
  bool momo = true,
  bool momoSandbox = true,
}) => {
  'providers': [
    {'provider': 'payos', 'enabled': payos, 'sandbox': false},
    {'provider': 'momo', 'enabled': momo, 'sandbox': momoSandbox},
  ],
  'minAmount': 10000,
  'maxAmount': 50000000,
};

Map<String, dynamic> topupOrderJson({
  int orderCode = 1792493859898123,
  String provider = 'payos',
  int amount = 200000,
  String status = 'pending',
  bool payable = true,
}) => {
  'orderCode': orderCode,
  'provider': provider,
  'amount': amount,
  'status': status,
  'checkoutUrl': status == 'pending' && payable
      ? 'https://pay.test/$orderCode'
      : null,
  'expiresAt': '2026-11-10T08:45:00.000Z',
  'paidAt': status == 'paid' ? '2026-11-10T08:31:00.000Z' : null,
  'createdAt': _created,
};

Map<String, dynamic> bankAccountJson({
  int id = 1,
  String bankCode = 'VCB',
  String accountNumber = '0123456789',
  String holder = 'NGUYEN VAN B',
  bool isDefault = true,
}) => {
  'id': id,
  'bankCode': bankCode,
  'bankName': 'Ngân hàng TMCP Ngoại thương Việt Nam',
  'accountNumber': accountNumber,
  'accountHolderName': holder,
  'isDefault': isDefault,
  'createdAt': _created,
};

Map<String, dynamic> withdrawalOptionsJson({
  int available = 1500000,
  int remainingToday = 20000000,
}) => {
  'minAmount': 50000,
  'dailyLimit': 20000000,
  'remainingToday': remainingToday,
  'availableBalance': available,
};

Map<String, dynamic> withdrawalJson({
  int id = 1,
  int amount = 500000,
  String status = 'pending',
  String? adminNote,
  String? reference,
}) => {
  'id': id,
  'code': 'LMW$id',
  'amount': amount,
  'feeAmount': 0,
  'bankSnapshot': {
    'bankCode': 'VCB',
    'bankName': 'Ngân hàng TMCP Ngoại thương Việt Nam',
    'accountNumber': '0123456789',
    'accountHolderName': 'NGUYEN VAN B',
  },
  'status': status,
  'payoutReference': reference,
  'adminNote': adminNote,
  'processedAt': null,
  'createdAt': _created,
};

// The gateway's page: records what was opened and comes back with
// `returnTo` (a legalmate://topup-result/... URL), or null as if the user
// closed the browser.
class FakePaymentBrowser implements PaymentBrowser {
  FakePaymentBrowser([this.returnTo]);

  Uri? returnTo;
  final opened = <String>[];

  @override
  Future<Uri?> open(String checkoutUrl) async {
    opened.add(checkoutUrl);
    return returnTo;
  }
}
