import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/services/core/api_exception.dart';
import 'package:legalmate/services/core/session_store.dart';
import 'package:legalmate/state/auth_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late ProviderContainer container;

  setUp(() {
    backend = FakeBackend()
      ..on('POST /auth/logout', (_) => FakeResponse.ok(null));
    store = MemorySessionStore();
  });

  tearDown(() => container.dispose());

  // Reads the controller and lets the start-up restore finish.
  Future<AuthState> start() async {
    container = testContainer(backend, store);
    container.read(authControllerProvider);
    await pumpEventQueue();
    return container.read(authControllerProvider);
  }

  AuthController controller() =>
      container.read(authControllerProvider.notifier);

  StoredSession saved(String role) => StoredSession(
    refreshToken: 'refresh-0',
    user: AuthUser.fromJson(userJson(name: 'Saved', role: role)),
  );

  test('nothing saved: signed out without calling the backend', () async {
    expect(await start(), isA<SignedOut>());
    expect(backend.requests, isEmpty);
  });

  test(
    'a saved session opens with the fresh user from /auth/refresh',
    () async {
      store.session = saved('user');
      backend.on(
        'POST /auth/refresh',
        (_) => FakeResponse.ok(
          sessionJson(
            user: userJson(name: 'Fresh', role: 'lawyer'),
          ),
        ),
      );

      final state = await start();

      expect(backend.requestsTo('POST /auth/refresh').single.data, {
        'refresh_token': 'refresh-0',
      });
      expect(state, isA<SignedIn>());
      expect((state as SignedIn).user.name, 'Fresh');
      expect(state.user.role, UserRole.lawyer);
    },
  );

  test('offline at start-up: opens on the saved user', () async {
    store.session = saved('lawyer');
    backend.on('POST /auth/refresh', (_) => throw FakeBackend.networkDown);

    final state = await start();

    expect((state as SignedIn).user.name, 'Saved');
    expect(store.session, isNotNull);
  });

  test('session over at start-up: signed out with the reason', () async {
    store.session = saved('user');
    backend.on(
      'POST /auth/refresh',
      (_) => FakeResponse.error(401, 'Phiên đăng nhập đã hết hạn'),
    );

    final state = await start();

    expect((state as SignedOut).notice, 'Phiên đăng nhập đã hết hạn');
    expect(store.session, isNull);
  });

  test('login signs in a client or a lawyer and saves the session', () async {
    await start();
    backend.on(
      'POST /auth/login',
      (_) => FakeResponse.ok(sessionJson(user: userJson(role: 'lawyer'))),
    );

    await controller().login(' lawyer@example.com ', 'Demo@123');
    await pumpEventQueue();

    expect(backend.requestsTo('POST /auth/login').single.data, {
      'email': 'lawyer@example.com',
      'password': 'Demo@123',
    });
    final state = container.read(authControllerProvider) as SignedIn;
    expect(state.user.role, UserRole.lawyer);
    expect(store.session?.refreshToken, 'refresh-1');
  });

  for (final role in ['admin', 'accountant']) {
    test('the $role is turned away and its Keycloak session ended', () async {
      await start();
      backend.on(
        'POST /auth/login',
        (_) => FakeResponse.ok(
          sessionJson(
            refreshToken: '$role-refresh',
            user: userJson(role: role),
          ),
        ),
      );

      await expectLater(
        controller().login('$role@example.com', 'Password123@'),
        throwsA(isA<AdminNotSupported>()),
      );

      expect(backend.requestsTo('POST /auth/logout').single.data, {
        'refresh_token': '$role-refresh',
      });
      expect(container.read(authControllerProvider), isA<SignedOut>());
      expect(store.session, isNull);
    });
  }

  test('a failed login passes the backend error on', () async {
    await start();
    backend.on(
      'POST /auth/login',
      (_) => FakeResponse.error(403, 'Email chưa được xác nhận', {
        'reason': 'emailNotVerified',
      }),
    );

    await expectLater(
      controller().login('new@example.com', 'Demo@123'),
      throwsA(
        isA<ApiException>().having(
          (e) => e.reason,
          'reason',
          'emailNotVerified',
        ),
      ),
    );
    expect(container.read(authControllerProvider), isA<SignedOut>());
  });

  test('logout ends the session on the backend and signs out', () async {
    store.session = saved('user');
    backend.on('POST /auth/refresh', (_) => FakeResponse.ok(sessionJson()));
    await start();

    await controller().logout();

    expect(backend.requestsTo('POST /auth/logout'), hasLength(1));
    expect(container.read(authControllerProvider), isA<SignedOut>());
    expect(store.session, isNull);
  });

  test(
    'the backend ending the session later signs out with the reason',
    () async {
      store.session = saved('user');
      backend.on('POST /auth/refresh', (_) => FakeResponse.ok(sessionJson()));
      await start();

      backend.on(
        'POST /auth/refresh',
        (_) => FakeResponse.error(401, 'Tài khoản đã bị khoá'),
      );
      await container.read(authSessionProvider).refresh();
      await pumpEventQueue();

      final state = container.read(authControllerProvider) as SignedOut;
      expect(state.notice, 'Tài khoản đã bị khoá');
    },
  );
}
