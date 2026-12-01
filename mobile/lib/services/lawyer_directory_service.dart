import 'package:dio/dio.dart';

import '../models/lawyer.dart';
import '../models/review_filter.dart';
import '../models/lawyer_query.dart';
import '../models/paged.dart';
import '../models/practice_area.dart';
import 'core/api_exception.dart';

// The public lawyer endpoints, no sign-in needed, as
// frontend/services/lawyer-directory.service.ts and
// practice-area.service.ts.
class LawyerDirectoryService {
  LawyerDirectoryService(this._dio);

  final Dio _dio;

  Future<Paged<LawyerSummary>> search(
    LawyerQuery query, {
    int page = 1,
    int limit = 12,
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/lawyers',
      queryParameters: {...query.toParams(), 'page': page, 'limit': limit},
    );
    return Paged.fromEnvelope(response.data!, LawyerSummary.fromJson);
  });

  // These lawyers only, in the order given (the AI assistant's answer cards).
  Future<List<LawyerSummary>> bySlugs(List<String> slugs) => guardApi(() async {
    if (slugs.isEmpty) return const <LawyerSummary>[];
    final response = await _dio.get<Map<String, dynamic>>(
      '/lawyers',
      queryParameters: {
        'slugs': slugs.take(10).join(','),
        'page': 1,
        'limit': 10,
      },
    );
    final found = Paged.fromEnvelope(response.data!, LawyerSummary.fromJson);
    final bySlug = {for (final lawyer in found.items) lawyer.slug: lawyer};
    return [for (final slug in slugs) ?bySlug[slug]];
  });

  Future<LawyerProfile> profile(String slug) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/lawyers/${Uri.encodeComponent(slug)}',
    );
    return LawyerProfile.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  Future<Paged<LawyerReview>> reviews(
    String slug, {
    int page = 1,
    int limit = 5,
    ReviewFilter filter = const ReviewFilter(),
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/lawyers/${Uri.encodeComponent(slug)}/reviews',
      queryParameters: {'page': page, 'limit': limit, ...filter.toQuery()},
    );
    return Paged.fromEnvelope(response.data!, LawyerReview.fromJson);
  });

  Future<List<Province>> provinces() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/lawyers/provinces');
    return [
      for (final json in response.data!['data'] as List)
        Province(
          (json as Map<String, dynamic>)['province'] as String,
          (json['count'] as num).toInt(),
        ),
    ];
  });

  // Active areas, in the admin's order.
  Future<List<PracticeArea>> practiceAreas() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/practice-areas');
    return [
      for (final json in response.data!['data'] as List)
        PracticeArea.fromJson(json as Map<String, dynamic>),
    ];
  });
}
