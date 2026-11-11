import 'package:dio/dio.dart';

import '../models/paged.dart';
import '../models/wallet.dart';
import 'core/api_exception.dart';

// The wallet's ledger (frontend/services/wallet.service.ts). The balances
// are AccountService.wallet(), shared with the home and booking screens.
class WalletService {
  WalletService(this._dio);

  final Dio _dio;

  static const pageSize = 20;

  Future<Paged<WalletTransaction>> transactions({int page = 1}) =>
      guardApi(() async {
        final response = await _dio.get<Map<String, dynamic>>(
          '/wallets/me/transactions',
          queryParameters: {'page': page, 'limit': pageSize},
        );
        return Paged.fromEnvelope(response.data!, WalletTransaction.fromJson);
      });
}
