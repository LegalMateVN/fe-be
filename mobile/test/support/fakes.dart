import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:legalmate/services/session_store.dart';

class MemorySessionStore implements SessionStore {
  MemorySessionStore([this.session]);

  StoredSession? session;

  @override
  Future<StoredSession?> read() async => session;

  @override
  Future<void> write(StoredSession session) async => this.session = session;

  @override
  Future<void> clear() async => session = null;
}

class FakeResponse {
  const FakeResponse(this.statusCode, [this.body]);

  // Envelope `{ data, statusCode, message }`, as every backend endpoint.
  factory FakeResponse.ok(Object? data, {String message = 'OK'}) =>
      FakeResponse(200, {'data': data, 'statusCode': 200, 'message': message});

  factory FakeResponse.error(int statusCode, String message, [Object? data]) =>
      FakeResponse(statusCode, {
        'data': data,
        'statusCode': statusCode,
        'message': message,
      });

  final int statusCode;
  final Object? body;
}

typedef FakeHandler = FutureOr<FakeResponse> Function(RequestOptions request);

// Stands in for the backend: answers "METHOD /path" from `handlers`, records
// every request. A handler that throws [networkDown] makes the request fail
// as if the backend can't be reached.
class FakeBackend implements HttpClientAdapter {
  final handlers = <String, FakeHandler>{};
  final requests = <RequestOptions>[];

  static const networkDown = _NetworkDown();

  void on(String route, FakeHandler handler) => handlers[route] = handler;

  List<RequestOptions> requestsTo(String route) => requests
      .where((request) => '${request.method} ${request.path}' == route)
      .toList();

  @override
  Future<ResponseBody> fetch(
    RequestOptions options,
    Stream<Uint8List>? requestStream,
    Future<void>? cancelFuture,
  ) async {
    // A copy: a retried request reuses (and changes) the same options.
    requests.add(options.copyWith(headers: Map.of(options.headers)));
    final handler = handlers['${options.method} ${options.path}'];
    final FakeResponse response;
    try {
      response = handler == null
          ? FakeResponse.error(404, 'Not found')
          : await handler(options);
    } on _NetworkDown {
      throw DioException.connectionError(
        requestOptions: options,
        reason: 'Fake backend is down',
      );
    }
    return ResponseBody.fromString(
      jsonEncode(response.body),
      response.statusCode,
      headers: {
        Headers.contentTypeHeader: [Headers.jsonContentType],
      },
    );
  }

  @override
  void close({bool force = false}) {}
}

class _NetworkDown implements Exception {
  const _NetworkDown();
}

Dio fakeDio(FakeBackend backend) =>
    Dio(BaseOptions(baseUrl: 'http://backend.test'))
      ..httpClientAdapter = backend;

Map<String, dynamic> userJson({
  int id = 1,
  String name = 'Nguyen Van A',
  String email = 'client@example.com',
  String role = 'user',
}) => {'id': id, 'name': name, 'email': email, 'role': role};

// The data of /auth/login and /auth/refresh.
Map<String, dynamic> sessionJson({
  String accessToken = 'access-1',
  String refreshToken = 'refresh-1',
  int expiresIn = 900,
  Map<String, dynamic>? user,
}) => {
  'access_token': accessToken,
  'expires_in': expiresIn,
  'refresh_token': refreshToken,
  'refresh_expires_in': 2592000,
  'user': user ?? userJson(),
};
