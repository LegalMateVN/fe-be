import 'package:dio/dio.dart';

import '../models/account.dart';
import 'core/api_exception.dart';

// Signed-in reads for the home and account screens: wallet, unread
// notifications, the lawyer's own profile status.
class AccountService {
  AccountService(this._dio);

  final Dio _dio;

  Future<WalletSummary> wallet() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/wallets/me');
    return WalletSummary.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  Future<int> unreadNotifications() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/notifications/unread-count',
    );
    final data = response.data!['data'] as Map<String, dynamic>;
    return (data['count'] as num?)?.toInt() ?? 0;
  });

  Future<MyLawyerOverview> myLawyerProfile() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/lawyers/me');
    return MyLawyerOverview.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });
}
