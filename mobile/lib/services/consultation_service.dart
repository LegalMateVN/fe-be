import 'package:dio/dio.dart';

import '../models/booking.dart';
import '../models/consultation.dart';
import '../models/paged.dart';
import 'core/api_exception.dart';

// The client's side of frontend/services/consultation.service.ts and
// report.service.ts, plus the lawyer's free times the booking panel reads
// (getLawyerAvailability of lawyer-directory.service.ts).
class ConsultationService {
  ConsultationService(this._dio);

  final Dio _dio;

  static Map<String, dynamic> _data(Response<Map<String, dynamic>> response) =>
      response.data!['data'] as Map<String, dynamic>;

  Future<LawyerAvailability> availability(String lawyerSlug) =>
      guardApi(() async {
        final response = await _dio.get<Map<String, dynamic>>(
          '/lawyers/${Uri.encodeComponent(lawyerSlug)}/availability',
        );
        return LawyerAvailability.fromJson(_data(response));
      });

  // Books a scheduled consultation; the price is held from the wallet.
  Future<ClientConsultation> book({
    required int serviceId,
    required DateTime startAt,
    required String problemDescription,
    // One of the client's vouchers (V3); the backend works out the discount.
    int? userVoucherId,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/consultations',
      data: {
        'serviceId': serviceId,
        'startAt': startAt.toUtc().toIso8601String(),
        'problemDescription': problemDescription,
        'userVoucherId': ?userVoucherId,
      },
    );
    return ClientConsultation.fromJson(_data(response));
  });

  // Asks a lawyer who is available now; the price is held and the lawyer
  // has instantResponseSeconds to accept.
  Future<ClientConsultation> requestInstant({
    required int serviceId,
    required String problemDescription,
    int? userVoucherId,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/consultations/instant',
      data: {
        'serviceId': serviceId,
        'problemDescription': problemDescription,
        'userVoucherId': ?userVoucherId,
      },
    );
    return ClientConsultation.fromJson(_data(response));
  });

  Future<Paged<ClientConsultation>> list(
    ClientConsultationTab tab, {
    int page = 1,
    int limit = 10,
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/consultations',
      queryParameters: {'tab': tab.value, 'page': page, 'limit': limit},
    );
    return Paged.fromEnvelope(response.data!, ClientConsultation.fromJson);
  });

  Future<ClientConsultationDetail> detail(String slug) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/consultations/${Uri.encodeComponent(slug)}',
    );
    return ClientConsultationDetail.fromJson(_data(response));
  });

  // Also withdraws an instant request the lawyer hasn't taken yet.
  Future<ClientConsultationDetail> cancel(String slug, {String reason = ''}) =>
      guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/consultations/${Uri.encodeComponent(slug)}/cancel',
          data: {'reason': reason},
        );
        return ClientConsultationDetail.fromJson(_data(response));
      });

  // The lawyer has not turned up (no message, no call) noShowCancelMinutes
  // into the running consultation: cancel with a full refund.
  Future<ClientConsultationDetail> cancelForAbsence(String slug) =>
      guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/consultations/${Uri.encodeComponent(slug)}/cancel-absent',
        );
        return ClientConsultationDetail.fromJson(_data(response));
      });

  // A first review, or a change to it.
  Future<ConsultationReview> saveReview(
    String slug, {
    required int rating,
    required String comment,
    required bool isAnonymous,
    required bool isUpdate,
  }) => guardApi(() async {
    final path = '/consultations/${Uri.encodeComponent(slug)}/review';
    final data = {
      'rating': rating,
      'comment': comment,
      'isAnonymous': isAnonymous,
    };
    final response = isUpdate
        ? await _dio.patch<Map<String, dynamic>>(path, data: data)
        : await _dio.post<Map<String, dynamic>>(path, data: data);
    return ConsultationReview.fromJson(_data(response))!;
  });

  // A report on the lawyer, or (dispute_refund) a dispute of the
  // consultation.
  Future<ConsultationReport> report(
    String slug, {
    required ReportCategory category,
    required String description,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/consultations/${Uri.encodeComponent(slug)}/reports',
      data: {'category': category.value, 'description': description},
    );
    return ConsultationReport.fromJson(_data(response));
  });
}
