import 'package:dio/dio.dart';

import '../models/paged.dart';
import '../models/withdrawal.dart';
import 'core/api_exception.dart';

// Bank accounts and withdrawals (frontend/services/withdrawal.service.ts).
class WithdrawalService {
  WithdrawalService(this._dio);

  final Dio _dio;

  static const pageSize = 10;

  Future<List<BankAccount>> bankAccounts() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/bank-accounts');
    return [
      for (final json in response.data!['data'] as List? ?? const [])
        BankAccount.fromJson(json as Map<String, dynamic>),
    ];
  });

  Future<BankAccount> createBankAccount({
    required String bankCode,
    required String bankName,
    required String accountNumber,
    required String accountHolderName,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/bank-accounts',
      data: {
        'bankCode': bankCode,
        'bankName': bankName,
        'accountNumber': accountNumber,
        'accountHolderName': accountHolderName,
      },
    );
    return BankAccount.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // Only the fields given change.
  Future<BankAccount> updateBankAccount(
    int id, {
    String? bankCode,
    String? bankName,
    String? accountNumber,
    String? accountHolderName,
    bool? isDefault,
  }) => guardApi(() async {
    final response = await _dio.patch<Map<String, dynamic>>(
      '/bank-accounts/$id',
      data: {
        'bankCode': ?bankCode,
        'bankName': ?bankName,
        'accountNumber': ?accountNumber,
        'accountHolderName': ?accountHolderName,
        'isDefault': ?isDefault,
      },
    );
    return BankAccount.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // Refused while a withdrawal to it is still waiting for an admin.
  Future<void> deleteBankAccount(int id) =>
      guardApi(() => _dio.delete<void>('/bank-accounts/$id'));

  Future<WithdrawalOptions> options() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/wallets/me/withdrawals/options',
    );
    return WithdrawalOptions.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  // Mails the owner a 6-digit code for this account and amount, after the
  // backend checked the request would go through. One a minute.
  Future<WithdrawalCodeSent> sendCode({
    required int bankAccountId,
    required int amount,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/wallets/me/withdrawals/code',
      data: {'bankAccountId': bankAccountId, 'amount': amount},
    );
    return WithdrawalCodeSent.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  // Needs the code mailed for the same account and amount. The money
  // leaves the balance at once and comes back if refused or cancelled.
  Future<Withdrawal> create({
    required int bankAccountId,
    required int amount,
    required String code,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/wallets/me/withdrawals',
      data: {'bankAccountId': bankAccountId, 'amount': amount, 'code': code},
    );
    return Withdrawal.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  Future<Paged<Withdrawal>> withdrawals({int page = 1}) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/wallets/me/withdrawals',
      queryParameters: {'page': page, 'limit': pageSize},
    );
    return Paged.fromEnvelope(response.data!, Withdrawal.fromJson);
  });

  Future<Withdrawal> cancel(int id) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/wallets/me/withdrawals/$id/cancel',
    );
    return Withdrawal.fromJson(response.data!['data'] as Map<String, dynamic>);
  });
}
