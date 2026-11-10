import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/services/core/api_exception.dart';
import 'package:legalmate/services/auth_service.dart';
import 'package:legalmate/services/core/auth_session.dart';
import 'package:legalmate/services/core/session_store.dart';

import '../support/fakes.dart';

void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late DateTime now;
  late AuthSession session;

  setUp(() {
    backend = FakeBackend();
    store = MemorySessionStore();
    now = DateTime(2026, 11, 10, 9);
    session = AuthSession(
      authService: AuthService(fakeDio(backend)),
      store: store,
      clock: () => now,
    );
  });

  tearDown(() => session.dispose());

  Future<void> signIn() => session.start(LoginResult.fromJson(sessionJson()));

  test('start keeps the refresh token and user in the store', () async {
    await signIn();

    expect(session.isActive, isTrue);
    expect(store.session?.refreshToken, 'refresh-1');
    expect(store.session?.user.email, 'client@example.com');
  });

  test('reuses the access token until 30 seconds before it expires', () async {
    backend.on(
      'POST /auth/refresh',
      (_) => FakeResponse.ok(sessionJson(accessToken: 'access-2')),
    );
    await signIn();

    now = now.add(const Duration(minutes: 14));
    expect(await session.validAccessToken(), 'access-1');
    expect(backend.requests, isEmpty);

    now = now.add(const Duration(seconds: 31));
    expect(await session.validAccessToken(), 'access-2');
    final refresh = backend.requestsTo('POST /auth/refresh').single;
    expect(refresh.data, {'refresh_token': 'refresh-1'});
  });

  test('concurrent refreshes share one /auth/refresh call', () async {
    final answer = Completer<FakeResponse>();
    backend.on('POST /auth/refresh', (_) => answer.future);
    await signIn();

    final tokens = Future.wait([
      session.refresh(),
      session.refresh(),
      session.refresh(),
    ]);
    answer.complete(FakeResponse.ok(sessionJson(accessToken: 'access-2')));

    expect(await tokens, ['access-2', 'access-2', 'access-2']);
    expect(backend.requestsTo('POST /auth/refresh'), hasLength(1));
  });

  test('refresh sends the fresh user from the backend', () async {
    backend.on(
      'POST /auth/refresh',
      (_) => FakeResponse.ok(
        sessionJson(
          user: userJson(name: 'Tran Thi B', role: 'lawyer'),
        ),
      ),
    );
    final users = <AuthUser>[];
    session.userChanges.listen(users.add);
    await store.write(
      StoredSession(
        refreshToken: 'refresh-1',
        user: AuthUser.fromJson(userJson()),
      ),
    );

    expect((await session.restore())?.name, 'Nguyen Van A');
    await session.refresh();
    await pumpEventQueue();

    expect(users.single.name, 'Tran Thi B');
    expect(session.user?.role, UserRole.lawyer);
    expect(store.session?.user.name, 'Tran Thi B');
  });

  test(
    'a 401 from refresh ends the session with the backend message',
    () async {
      backend.on(
        'POST /auth/refresh',
        (_) => FakeResponse.error(401, 'Tài khoản đã bị khoá'),
      );
      final ended = <SessionEnded>[];
      session.ended.listen(ended.add);
      await signIn();

      expect(await session.refresh(), isNull);
      await pumpEventQueue();

      expect(session.isActive, isFalse);
      expect(store.session, isNull);
      expect(ended.single.message, 'Tài khoản đã bị khoá');
      expect(await session.validAccessToken(), isNull);
    },
  );

  test(
    'keeps the session when the backend is down or Keycloak answers 503',
    () async {
      await signIn();

      backend.on('POST /auth/refresh', (_) => throw FakeBackend.networkDown);
      await expectLater(
        session.refresh(),
        throwsA(
          isA<ApiException>().having((e) => e.isNetworkError, 'network', true),
        ),
      );

      backend.on(
        'POST /auth/refresh',
        (_) => FakeResponse.error(503, 'Dịch vụ đăng nhập tạm thời gián đoạn'),
      );
      await expectLater(
        session.refresh(),
        throwsA(isA<ApiException>().having((e) => e.statusCode, 'status', 503)),
      );

      expect(session.isActive, isTrue);
      expect(store.session?.refreshToken, 'refresh-1');
    },
  );

  test(
    'signOut ends the Keycloak session, even offline it forgets the tokens',
    () async {
      backend.on('POST /auth/logout', (_) => FakeResponse.ok(null));
      await signIn();
      await session.signOut();

      expect(backend.requestsTo('POST /auth/logout').single.data, {
        'refresh_token': 'refresh-1',
      });
      expect(store.session, isNull);

      backend.on('POST /auth/logout', (_) => throw FakeBackend.networkDown);
      await signIn();
      await session.signOut();
      expect(session.isActive, isFalse);
      expect(store.session, isNull);
    },
  );

  test(
    'a refresh answered after signing out does not bring the session back',
    () async {
      final answer = Completer<FakeResponse>();
      backend
        ..on('POST /auth/refresh', (_) => answer.future)
        ..on('POST /auth/logout', (_) => FakeResponse.ok(null));
      await signIn();

      final token = session.refresh();
      await session.signOut();
      answer.complete(FakeResponse.ok(sessionJson(accessToken: 'access-2')));

      expect(await token, isNull);
      expect(session.isActive, isFalse);
      expect(store.session, isNull);
    },
  );
}
