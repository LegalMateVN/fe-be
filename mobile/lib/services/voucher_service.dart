import 'package:dio/dio.dart';

import '../models/paged.dart';
import '../models/voucher.dart';
import 'core/api_exception.dart';

// frontend/services/voucher.service.ts, the client's part: the voucher
// wallet and saving a code.
class VoucherService {
  VoucherService(this._dio);

  final Dio _dio;

  // One tab: usable ones running out first, used ones newest first.
  Future<Paged<MyVoucher>> mine({
    required UserVoucherStatus status,
    int page = 1,
    int limit = 10,
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/vouchers',
      queryParameters: {'status': status.value, 'page': page, 'limit': limit},
    );
    return Paged.fromEnvelope(response.data!, MyVoucher.fromJson);
  });

  // Adds a running campaign's voucher by its code (any case).
  Future<MyVoucher> claim(String code) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/vouchers/claim',
      data: {'code': code},
    );
    return MyVoucher.fromJson(response.data!['data'] as Map<String, dynamic>);
  });
}
