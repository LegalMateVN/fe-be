import 'package:dio/dio.dart';

import '../models/availability.dart';
import 'core/api_exception.dart';

// The lawyer's own open hours, as the availability part of
// frontend/services/lawyer.service.ts. Every change answers the whole list
// again.
class AvailabilityService {
  AvailabilityService(this._dio);

  final Dio _dio;

  static const _path = '/lawyers/me/availabilities';

  static MyAvailability _availability(
    Response<Map<String, dynamic>> response,
  ) => MyAvailability.fromJson(response.data!['data'] as Map<String, dynamic>);

  Future<MyAvailability> list() => guardApi(() async {
    return _availability(await _dio.get<Map<String, dynamic>>(_path));
  });

  // Opens each window (`startAt` / `endAt` as UTC ISO strings).
  Future<MyAvailability> add(List<Map<String, String>> windows) =>
      guardApi(() async {
        return _availability(
          await _dio.post<Map<String, dynamic>>(
            _path,
            data: {'windows': windows},
          ),
        );
      });

  // A window nobody booked.
  Future<MyAvailability> delete(int id) => guardApi(() async {
    return _availability(await _dio.delete<Map<String, dynamic>>('$_path/$id'));
  });

  // A window with bookings: the backend rejects or cancels each one
  // (refunded in full, `reason` sent to the client) in the same
  // transaction.
  Future<MyAvailability> forceDelete(int id, {required String reason}) =>
      guardApi(() async {
        return _availability(
          await _dio.post<Map<String, dynamic>>(
            '$_path/$id/force-delete',
            data: {'reason': reason},
          ),
        );
      });
}
