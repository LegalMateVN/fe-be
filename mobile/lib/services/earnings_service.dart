import 'package:dio/dio.dart';

import '../models/consultation.dart' show SettlementStatus;
import '../models/earnings.dart';
import '../models/paged.dart';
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

  // One consultation a row, newest first; every state but cancelled ones
  // unless a status is given.
  Future<Paged<EarningsRow>> rows({
    SettlementStatus? status,
    int page = 1,
    int limit = 10,
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/lawyer/earnings',
      queryParameters: {
        'settlementStatus': ?status?.value,
        'page': page,
        'limit': limit,
      },
    );
    return Paged.fromEnvelope(response.data!, EarningsRow.fromJson);
  });
}
