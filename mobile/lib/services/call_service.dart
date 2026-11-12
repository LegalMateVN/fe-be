import 'package:dio/dio.dart';

import '../models/call.dart';
import 'core/api_exception.dart';

// The call of one consultation (frontend/services/call.service.ts,
// phase2-data-model.md §4 "Gọi điện trong phiên").
class CallService {
  CallService(this._dio);

  final Dio _dio;

  // Calling, picking up and rejoining are all this one request: what it
  // does depends on the call the consultation already has, which the
  // backend decides. It also issues the next token mid-call.
  Future<CallCredential> join(String consultationSlug) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/consultations/${Uri.encodeComponent(consultationSlug)}/call',
    );
    return CallCredential.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  // Hanging up, refusing and giving up are one route: the backend works
  // out which from who sent it and whether the call had been answered.
  Future<void> end(String consultationSlug) => guardApi(() async {
    await _dio.post<void>(
      '/consultations/${Uri.encodeComponent(consultationSlug)}/call/end',
    );
  });

  // Whatever call this person has open, on any screen. Null is the usual
  // answer, which is why the ringer can ask on every sync.
  Future<CurrentCall?> current() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/conversations/current-call',
    );
    final data = response.data!['data'];
    return data is Map<String, dynamic> ? CurrentCall.fromJson(data) : null;
  });
}
