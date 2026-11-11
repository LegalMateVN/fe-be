import 'package:dio/dio.dart';

import '../models/conversation.dart';
import 'core/api_exception.dart';

// This device's registration for realtime (frontend/services/
// realtime.service.ts). Registering again is the heartbeat; for a lawyer it
// is also what keeps them online for instant requests.
class RealtimeService {
  RealtimeService(this._dio);

  final Dio _dio;

  Future<RealtimeSession> register(String deviceId) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/realtime/devices',
      data: {'deviceId': deviceId},
    );
    return RealtimeSession.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  Future<void> forget(String deviceId) => guardApi(() async {
    await _dio.delete<void>('/realtime/devices/$deviceId');
  });

  // Agora Signaling credential for this device; asked for at login and
  // again before it expires.
  Future<SignalingToken> signalingToken(String deviceId) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/realtime/signaling-token',
      data: {'deviceId': deviceId},
    );
    return SignalingToken.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  Future<HintVerificationKey> hintVerificationKey() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/realtime/hint-verification-key',
    );
    return HintVerificationKey.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });
}
