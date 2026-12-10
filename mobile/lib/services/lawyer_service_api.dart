import 'package:dio/dio.dart';

import '../models/lawyer_service.dart';
import 'core/api_exception.dart';

// The lawyer's own services, as the services part of
// frontend/services/lawyer.service.ts. Every change answers the whole list
// again.
class LawyerServiceApi {
  LawyerServiceApi(this._dio);

  final Dio _dio;

  static const _path = '/lawyers/me/services';

  static MyServices _services(Response<Map<String, dynamic>> response) =>
      MyServices.fromJson(response.data!['data'] as Map<String, dynamic>);

  Future<MyServices> list() => guardApi(() async {
    return _services(await _dio.get<Map<String, dynamic>>(_path));
  });

  // The fee a client hiring the lawyer now is charged, and the new-lawyer
  // fee while it runs (the home screen's countdown card).
  Future<MyLawyerFee> myFee() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/lawyers/me/fee');
    return MyLawyerFee.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  Future<MyServices> create(LawyerServiceInput input) => guardApi(() async {
    return _services(
      await _dio.post<Map<String, dynamic>>(_path, data: input.toJson()),
    );
  });

  Future<MyServices> update(int id, LawyerServiceInput input) =>
      guardApi(() async {
        return _services(
          await _dio.patch<Map<String, dynamic>>(
            '$_path/$id',
            data: input.toJson(),
          ),
        );
      });

  // Switches bookings for the service on or off.
  Future<MyServices> setActive(int id, bool isActive) => guardApi(() async {
    return _services(
      await _dio.patch<Map<String, dynamic>>(
        '$_path/$id',
        data: {'isActive': isActive},
      ),
    );
  });

  // Refused (409) once someone booked it: switch it off instead.
  Future<MyServices> delete(int id) => guardApi(() async {
    return _services(await _dio.delete<Map<String, dynamic>>('$_path/$id'));
  });
}
