import 'package:dio/dio.dart';

import '../models/earnings.dart';
import 'core/api_exception.dart';

// frontend/services/earnings.service.ts: the lawyer's earnings.
class EarningsService {
  EarningsService(this._dio);

  final Dio _dio;

  Future<EarningsSummary> summary() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/lawyer/earnings/summary',
    );
    return EarningsSummary.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });
}
