import 'package:dio/dio.dart';

import 'core/api_exception.dart';

// This phone's push registration (backend PushController). The token goes
// in the body, never the URL.
class PushService {
  PushService(this._dio);

  final Dio _dio;

  Future<void> register({
    required String token,
    required String platform,
    required String language,
  }) => guardApi(() async {
    await _dio.post<void>(
      '/push/tokens',
      data: {'token': token, 'platform': platform, 'language': language},
    );
  });

  Future<void> remove(String token) => guardApi(() async {
    await _dio.post<void>('/push/tokens/remove', data: {'token': token});
  });
}
