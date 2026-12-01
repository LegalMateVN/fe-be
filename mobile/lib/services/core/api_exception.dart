import 'dart:convert';

import 'package:dio/dio.dart';

// A failed request, read from the backend's envelope
// `{ data, statusCode, message }` (message is already translated by the
// Accept-Language header). No statusCode means the backend was never reached.
class ApiException implements Exception {
  const ApiException({this.statusCode, this.message, this.data});

  final int? statusCode;
  final String? message;
  final Object? data;

  bool get isNetworkError => statusCode == null;

  // data.reason, e.g. "emailNotVerified" on a 403 from /auth/login.
  String? get reason {
    final data = this.data;
    return data is Map ? data['reason'] as String? : null;
  }

  factory ApiException.fromDio(DioException error) {
    final inner = error.error;
    if (inner is ApiException) return inner;
    final response = error.response;
    if (response == null) return const ApiException();
    var body = response.data;
    // A file download (ResponseType.bytes) gets its error envelope as
    // bytes too: read it, or the backend's translated message is lost.
    if (body is List<int>) {
      try {
        body = jsonDecode(utf8.decode(body));
      } on FormatException {
        body = null;
      }
    }
    if (body is Map) {
      return ApiException(
        statusCode: response.statusCode,
        message: body['message'] as String?,
        data: body['data'],
      );
    }
    return ApiException(statusCode: response.statusCode);
  }

  @override
  String toString() => 'ApiException($statusCode, $message)';
}

// Runs a request and turns a DioException into an ApiException.
Future<T> guardApi<T>(Future<T> Function() request) async {
  try {
    return await request();
  } on DioException catch (error) {
    throw ApiException.fromDio(error);
  }
}
