import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:legalmate/services/core/session_store.dart';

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
  const FakeResponse(this.statusCode, [this.body])
    : sse = null,
      keepsOpen = false,
      bytes = null,
      headers = const {};

  // A text/event-stream answer, one `data:` event per item. With
  // [keepsOpen] the stream is not closed after the last one, until the
  // request is cancelled.
  const FakeResponse.sse(
    List<Map<String, dynamic>> events, {
    this.keepsOpen = false,
  }) : statusCode = 200,
       body = null,
       sse = events,
       bytes = null,
       headers = const {};

  // A file download: raw bytes with their own headers (Content-Type,
  // Content-Disposition), not the JSON envelope.
  const FakeResponse.file(List<int> this.bytes, {this.headers = const {}})
    : statusCode = 200,
      body = null,
      sse = null,
      keepsOpen = false;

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
  final List<Map<String, dynamic>>? sse;
  final bool keepsOpen;
  final List<int>? bytes;
  final Map<String, String> headers;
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
    final bytes = response.bytes;
    if (bytes != null) {
      return ResponseBody.fromBytes(
        bytes,
        response.statusCode,
        headers: {
          for (final header in response.headers.entries)
            header.key.toLowerCase(): [header.value],
        },
      );
    }
    final events = response.sse;
    if (events != null && response.keepsOpen) {
      final stream = StreamController<Uint8List>();
      for (final event in events) {
        stream.add(utf8.encode('data: ${jsonEncode(event)}\n\n'));
      }
      cancelFuture?.whenComplete(stream.close);
      return ResponseBody(
        stream.stream,
        200,
        headers: {
          Headers.contentTypeHeader: ['text/event-stream'],
        },
      );
    }
    if (events != null) {
      return ResponseBody.fromString(
        events.map((event) => 'data: ${jsonEncode(event)}\n\n').join(),
        200,
        headers: {
          Headers.contentTypeHeader: ['text/event-stream'],
        },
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

// A paged list answer: `{ data, meta }`.
FakeResponse pagedResponse(
  List<Object?> items, {
  int page = 1,
  int? total,
  int limit = 12,
}) => FakeResponse(200, {
  'data': items,
  'statusCode': 200,
  'message': 'OK',
  'meta': {
    'page': page,
    'limit': limit,
    'total': total ?? items.length,
    'totalPages': total == null ? 1 : (total / limit).ceil(),
  },
});

// The public lists the client screens read on start, empty unless a test
// answers them itself.
void stubCatalog(
  FakeBackend backend, {
  List<Map<String, dynamic>> lawyers = const [],
  List<Map<String, dynamic>> areas = const [],
}) => backend
  ..on('GET /lawyers', (_) => pagedResponse(lawyers))
  ..on('GET /practice-areas', (_) => FakeResponse.ok(areas))
  ..on('GET /lawyers/provinces', (_) => FakeResponse.ok(const []));

Map<String, dynamic> areaJson(int id, String name, String slug) => {
  'id': id,
  'name': name,
  'nameEn': name,
  'slug': slug,
};

Map<String, dynamic> lawyerJson({
  String slug = 'lawyer-a',
  String name = 'Le Hoang Nam',
  double rating = 4.9,
  int reviews = 12,
  String status = 'offline',
  int? priceFrom = 300000,
  List<Map<String, dynamic>>? areas,
}) => {
  'slug': slug,
  'name': name,
  'avatarUrl': null,
  'bio': 'Criminal defence lawyer.',
  'yearsOfExperience': 20,
  'lawFirm': 'Hoang Nam Law',
  'province': 'Ho Chi Minh City',
  'practiceAreas': areas ?? [areaJson(2, 'Criminal law', 'hinh-su')],
  'avgRating': rating,
  'reviewCount': reviews,
  'completedCount': 40,
  'availabilityStatus': status,
  'priceFrom': priceFrom,
};
