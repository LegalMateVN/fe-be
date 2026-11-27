import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth.dart';
import 'package:legalmate/services/core/api_exception.dart';
import 'package:legalmate/state/auth_state.dart';
import 'package:legalmate/utils/pkce.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';
import '../support/fakes_google.dart';

// AuthController.loginWithGoogle (keycloak-auth.md, "Đăng nhập bằng
// Google"): the trip to Keycloak/Google in the in-app browser, then the
// code to POST /auth/google.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late FakeGoogleSignInBrowser browser;
  late ProviderContainer container;
  final config = GoogleSignInConfig.fromJson(googleConfigJson);

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend()
      ..on('POST /auth/google', (_) => FakeResponse.ok(sessionJson()));
    store = MemorySessionStore();
    browser = FakeGoogleSignInBrowser.signsIn();
  });

  tearDown(() => container.dispose());

  Future<AuthController> start() async {
    container = ProviderContainer(
      overrides: [
        ...testOverrides(backend, store),
        googleSignInBrowserProvider.overrideWithValue(browser),
      ],
    );
    container.read(authControllerProvider);
    await pumpEventQueue();
    return container.read(authControllerProvider.notifier);
  }

  test('opens Keycloak with PKCE and signs in with the code', () async {
    final controller = await start();

    expect(await controller.loginWithGoogle(config), isTrue);

    final opened = browser.opened.single;
    expect(opened.path, '/realms/legalmate/protocol/openid-connect/auth');
    expect(opened.queryParameters, {
      'client_id': 'legalmate-backend',
      'response_type': 'code',
      'scope': 'openid',
      'redirect_uri': 'legalmate://auth/google',
      'state': isNotEmpty,
      'code_challenge': isNotEmpty,
      'code_challenge_method': 'S256',
      'ui_locales': anyOf('vi', 'en'),
    });
    final sent = backend.requestsTo('POST /auth/google').single.data as Map;
    expect(sent['code'], 'code-1');
    expect(sent['redirectUri'], 'legalmate://auth/google');
    // The verifier only the app held, matching the challenge sent before.
    expect(
      Pkce.s256(sent['codeVerifier'] as String),
      opened.queryParameters['code_challenge'],
    );
    await pumpEventQueue();
    expect(container.read(authControllerProvider), isA<SignedIn>());
    expect(store.session?.refreshToken, 'refresh-1');
  });

  test('closing the browser or cancelling at Google is not an error', () async {
    final controller = await start();

    browser.answer = (_) => null;
    expect(await controller.loginWithGoogle(config), isFalse);
    browser.answer = (opened) => Uri.parse(
      'legalmate://auth/google?error=access_denied'
      '&state=${opened.queryParameters['state']}',
    );
    expect(await controller.loginWithGoogle(config), isFalse);

    expect(backend.requestsTo('POST /auth/google'), isEmpty);
    expect(container.read(authControllerProvider), isA<SignedOut>());
  });

  test("refuses an answer to a sign-in it didn't start", () async {
    final controller = await start();
    browser.answer = (_) =>
        Uri.parse('legalmate://auth/google?code=stolen&state=not-mine');

    await expectLater(
      controller.loginWithGoogle(config),
      throwsA(isA<GoogleSignInFailed>()),
    );
    expect(backend.requestsTo('POST /auth/google'), isEmpty);
  });

  test('passes the refusal of a lawyer account on', () async {
    backend.on(
      'POST /auth/google',
      (_) => FakeResponse.error(403, 'Use the lawyer sign-in', {
        'accountRole': 'lawyer',
      }),
    );
    final controller = await start();

    await expectLater(
      controller.loginWithGoogle(config),
      throwsA(
        isA<ApiException>().having((e) => e.statusCode, 'statusCode', 403),
      ),
    );
    expect(store.session, isNull);
  });
}
