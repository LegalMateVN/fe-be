import 'package:dio/dio.dart';

import '../models/legal.dart';
import 'core/api_exception.dart';

// The legal documents (as frontend/services/legal.service.ts). Public: read
// before there is an account. The language follows the Accept-Language
// header every request carries.
class LegalService {
  LegalService(this._dio);

  final Dio _dio;

  Future<LegalDocument> document(LegalSlug slug) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/legal/${slug.value}',
    );
    return LegalDocument.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });
}
