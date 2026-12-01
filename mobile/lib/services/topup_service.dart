import 'package:dio/dio.dart';

import '../models/topup.dart';
import 'core/api_exception.dart';

// Topping up through PayOS / MoMo (frontend/services/topup.service.ts).
class TopupService {
  TopupService(this._dio);

  final Dio _dio;

  Future<TopupOptions> options() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/wallets/me/topups/options',
    );
    return TopupOptions.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  // The order with its checkoutUrl. `client: app` makes the gateway send
  // the user back to legalmate://topup-result/:orderCode, which closes the
  // in-app browser (PaymentBrowser) instead of opening the web.
  Future<TopupOrder> create(PaymentProvider provider, int amount) =>
      guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/wallets/me/topups',
          data: {'provider': provider.value, 'amount': amount, 'client': 'app'},
        );
        return _order(response.data!);
      });

  Future<List<TopupOrder>> recent({int limit = 5}) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/wallets/me/topups',
      queryParameters: {'page': 1, 'limit': limit},
    );
    return [
      for (final json in response.data!['data'] as List? ?? const [])
        TopupOrder.fromJson(json as Map<String, dynamic>),
    ];
  });

  // A pending order is checked with the gateway on the way, so polling
  // this confirms a payment even without the gateway's webhook.
  Future<TopupOrder> get(int orderCode) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/wallets/me/topups/$orderCode',
    );
    return _order(response.data!);
  });

  // Checked with the gateway first: an order already paid comes back paid.
  Future<TopupOrder> cancel(int orderCode) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/wallets/me/topups/$orderCode/cancel',
    );
    return _order(response.data!);
  });

  TopupOrder _order(Map<String, dynamic> body) =>
      TopupOrder.fromJson(body['data'] as Map<String, dynamic>);
}
