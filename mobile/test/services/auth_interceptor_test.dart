import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth.dart';
import 'package:legalmate/services/core/api_client.dart';
import 'package:legalmate/services/core/api_exception.dart';
import 'package:legalmate/services/auth_service.dart';
import 'package:legalmate/services/core/auth_session.dart';

import '../support/fakes.dart';

void main() {
  late FakeBackend backend;
  late Dio dio;
  late AuthSession session;

  setUp(() async {
    backend = FakeBackend();
    dio = fakeDio(backend);
    session = AuthSession(
      authService: AuthService(dio),
      store: MemorySessionStore(),
    );
    dio.interceptors.add(
      AuthInterceptor(dio: dio, session: session, language: () => 'en'),
    );
    await session.start(LoginResult.fromJson(sessionJson()));
  });

  tearDown(() => session.dispose());

  String? bearer(RequestOptions request) =>
      request.headers['Authorization'] as String?;

  // 401 unless the request carries `token`.
  void protectedEndpoint(String token) => backend.on(
    'GET /wallets/me',
    (request) => bearer(request) == 'Bearer $token'
        ? FakeResponse.ok({'balance': 0})
        : FakeResponse.error(401, 'Unauthorized'),
  );

  test('adds the access token and the language', () async {
    protectedEndpoint('access-1');

    await dio.get<void>('/wallets/me');

    final request = backend.requests.single;
    expect(bearer(request), 'Bearer access-1');
    expect(request.headers['Accept-Language'], 'en');
    expect(request.headers['X-Client'], 'app');
  });

  test('sends /auth requests without the access token', () async {
    backend.on('POST /auth/forgot-password', (_) => FakeResponse.ok(null));

    await dio.post<void>('/auth/forgot-password', data: {'email': 'a@b.vn'});

    expect(bearer(backend.requests.single), isNull);
    expect(backend.requests.single.headers['Accept-Language'], 'en');
    // Sign-in included: the backend counts the app's sessions by it.
    expect(backend.requests.single.headers['X-Client'], 'app');
  });

  test('a 401 refreshes once and sends the request again', () async {
    protectedEndpoint('access-2');
    backend.on(
      'POST /auth/refresh',
      (_) => FakeResponse.ok(sessionJson(accessToken: 'access-2')),
    );

    final response = await dio.get<Map<String, dynamic>>('/wallets/me');

    expect(response.data?['data'], {'balance': 0});
    expect(backend.requests.map((r) => '${r.method} ${r.path} ${bearer(r)}'), [
      'GET /wallets/me Bearer access-1',
      'POST /auth/refresh null',
      'GET /wallets/me Bearer access-2',
    ]);
  });

  test('requests failing together wait for a single refresh', () async {
    protectedEndpoint('access-2');
    final answer = Completer<FakeResponse>();
    backend.on('POST /auth/refresh', (_) => answer.future);

    final responses = Future.wait([
      for (var i = 0; i < 3; i++) dio.get<void>('/wallets/me'),
    ]);
    await pumpEventQueue();
    answer.complete(FakeResponse.ok(sessionJson(accessToken: 'access-2')));
    await responses;

    expect(backend.requestsTo('POST /auth/refresh'), hasLength(1));
    expect(backend.requestsTo('GET /wallets/me').map(bearer), [
      ...List.filled(3, 'Bearer access-1'),
      ...List.filled(3, 'Bearer access-2'),
    ]);
  });

  test('an ended session fails the request and signs out', () async {
    protectedEndpoint('never');
    backend.on(
      'POST /auth/refresh',
      (_) => FakeResponse.error(401, 'Your session has expired'),
    );
    final ended = <SessionEnded>[];
    session.ended.listen(ended.add);

    await expectLater(
      dio.get<void>('/wallets/me'),
      throwsA(
        isA<DioException>().having(
          (e) => e.response?.statusCode,
          'status',
          401,
        ),
      ),
    );
    await pumpEventQueue();

    expect(session.isActive, isFalse);
    expect(ended.single.message, 'Your session has expired');
  });

  test('does not loop when the new token is refused too', () async {
    protectedEndpoint('never');
    backend.on(
      'POST /auth/refresh',
      (_) => FakeResponse.ok(sessionJson(accessToken: 'access-2')),
    );

    await expectLater(
      dio.get<void>('/wallets/me'),
      throwsA(isA<DioException>()),
    );

    expect(backend.requestsTo('GET /wallets/me'), hasLength(2));
    expect(backend.requestsTo('POST /auth/refresh'), hasLength(1));
    expect(session.isActive, isTrue);
  });

  test('a wrong password on /auth/login is not retried', () async {
    backend.on(
      'POST /auth/login',
      (_) => FakeResponse.error(401, 'Email hoặc mật khẩu không chính xác'),
    );

    final error = await AuthService(dio)
        .login('a@b.vn', 'wrong')
        .then<ApiException?>(
          (_) => null,
          onError: (Object e) => e as ApiException,
        );

    expect(error?.statusCode, 401);
    expect(error?.message, 'Email hoặc mật khẩu không chính xác');
    expect(backend.requestsTo('POST /auth/refresh'), isEmpty);
  });

  test(
    'backend unreachable while refreshing fails the request, keeps the session',
    () async {
      protectedEndpoint('access-2');
      backend.on('POST /auth/refresh', (_) => throw FakeBackend.networkDown);

      await expectLater(
        dio.get<void>('/wallets/me'),
        throwsA(isA<DioException>()),
      );

      expect(session.isActive, isTrue);
    },
  );
}
