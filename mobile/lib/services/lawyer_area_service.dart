import 'package:dio/dio.dart';

import '../models/consultation.dart';
import '../models/lawyer.dart';
import '../models/paged.dart';
import 'core/api_exception.dart';

// The lawyer's side of frontend/services/consultation.service.ts (their
// consultations and what they do with them) and lawyer.service.ts's
// "ready for an instant consultation" switch.
class LawyerAreaService {
  LawyerAreaService(this._dio);

  final Dio _dio;

  static Map<String, dynamic> _data(Response<Map<String, dynamic>> response) =>
      response.data!['data'] as Map<String, dynamic>;

  static String _path(String slug, [String action = '']) =>
      '/lawyer/consultations/${Uri.encodeComponent(slug)}$action';

  Future<Paged<LawyerConsultation>> consultations(
    LawyerConsultationTab tab, {
    ConsultationMode? mode,
    int page = 1,
    int limit = 10,
  }) => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/lawyer/consultations',
      queryParameters: {
        'tab': tab.value,
        'mode': ?mode?.value,
        'page': page,
        'limit': limit,
      },
    );
    return Paged.fromEnvelope(response.data!, LawyerConsultation.fromJson);
  });

  Future<LawyerConsultationDetail> consultation(String slug) =>
      guardApi(() async {
        final response = await _dio.get<Map<String, dynamic>>(_path(slug));
        return LawyerConsultationDetail.fromJson(_data(response));
      });

  // Takes the request: a scheduled one is booked, an instant one starts.
  Future<LawyerConsultationDetail> accept(String slug) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      _path(slug, '/accept'),
    );
    return LawyerConsultationDetail.fromJson(_data(response));
  });

  // Turns the request down; the client is refunded in full.
  Future<LawyerConsultationDetail> reject(String slug, {String reason = ''}) =>
      guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          _path(slug, '/reject'),
          data: {'reason': reason},
        );
        return LawyerConsultationDetail.fromJson(_data(response));
      });

  // Cancels an accepted booking; the reason is required and the client
  // refunded.
  Future<LawyerConsultationDetail> cancel(
    String slug, {
    required String reason,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      _path(slug, '/cancel'),
      data: {'reason': reason},
    );
    return LawyerConsultationDetail.fromJson(_data(response));
  });

  // The "Kết quả tư vấn": sending it completes the consultation.
  Future<LawyerConsultationDetail> submitOutcome(
    String slug, {
    required String summary,
    required String legalBasis,
    required String recommendations,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      _path(slug, '/summary'),
      data: {
        'summary': summary,
        'legalBasis': legalBasis,
        'recommendations': recommendations,
      },
    );
    return LawyerConsultationDetail.fromJson(_data(response));
  });

  // Online or not comes from the devices' heartbeat; GET /lawyers/me says
  // where it stands now.
  Future<AvailabilityStatus> availability() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/lawyers/me');
    return AvailabilityStatus.parse(_data(response)['availabilityStatus']);
  });

  // Switches between online and available_now; answers the new status.
  Future<AvailabilityStatus> setAvailableNow(bool availableNow) =>
      guardApi(() async {
        final response = await _dio.patch<Map<String, dynamic>>(
          '/lawyers/me/availability',
          data: {'availableNow': availableNow},
        );
        return AvailabilityStatus.parse(_data(response)['availabilityStatus']);
      });
}
