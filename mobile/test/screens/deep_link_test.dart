import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/router/routes/deep_link_routes.dart';
import 'package:legalmate/screens/auth/reset_password_screen.dart';
import 'package:legalmate/services/deep_links.dart';
import 'package:legalmate/state/deep_link_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_wallet.dart';

// Links from outside the app (step 10): the reset and confirmation emails,
// a top-up result opened outside the in-app browser.
void main() {
  group('deepLinkLocation', () {
    test('the web pages the emails and gateways link to', () {
      expect(
        deepLinkLocation(
          Uri.parse('https://legalmate.vn/reset-password?token=abc123'),
        ),
        '/reset-password?token=abc123',
      );
      expect(
        deepLinkLocation(Uri.parse('http://localhost:23001/login?verified=1')),
        Routes.loginVerified,
      );
      expect(
        deepLinkLocation(
          Uri.parse('https://legalmate.vn/lawyer/login?verified=1'),
        ),
        Routes.loginVerified,
      );
      expect(
        deepLinkLocation(Uri.parse('https://legalmate.vn/login')),
        Routes.login,
      );
      expect(
        deepLinkLocation(
          Uri.parse('https://legalmate.vn/wallet/topups/17924?code=00'),
        ),
        '/me/wallet/topups/17924?code=00',
      );
    });

    test("the app's own scheme", () {
      expect(
        deepLinkLocation(
          Uri.parse('legalmate://topup-result/17924?resultCode=0'),
        ),
        '/me/wallet/topups/17924?resultCode=0',
      );
      expect(
        deepLinkLocation(Uri.parse('legalmate://topup-result/17924')),
        '/me/wallet/topups/17924',
      );
      expect(
        deepLinkLocation(Uri.parse('legalmate://reset-password?token=t')),
        '/reset-password?token=t',
      );
      expect(
        deepLinkLocation(Uri.parse('legalmate://login?verified=1')),
        Routes.loginVerified,
      );
    });

    test('anything else is ignored', () {
      expect(deepLinkLocation(Uri.parse('https://legalmate.vn/')), isNull);
      expect(
        deepLinkLocation(Uri.parse('https://legalmate.vn/lawyers/abc')),
        isNull,
      );
      expect(deepLinkLocation(Uri.parse('legalmate://topup-result')), isNull);
      expect(deepLinkLocation(Uri.parse('mailto:a@b.c')), isNull);
    });
  });

  group('opening links', () {
    late FakeBackend backend;
    late MemorySessionStore store;
    late StreamController<Uri> links;

    setUp(() {
      backend = FakeBackend()
        ..on(
          'GET /notifications/unread-count',
          (_) => FakeResponse.ok({'count': 0}),
        )
        ..on('GET /wallets/me', (_) => FakeResponse.ok(walletJson()));
      stubCatalog(backend);
      store = MemorySessionStore();
      links = StreamController<Uri>.broadcast();
    });

    tearDown(() => links.close());

    Future<void> pumpApp(WidgetTester tester) => pumpTestApp(
      tester,
      backend,
      store,
      height: 1200,
      overrides: [
        deepLinksProvider.overrideWithValue(_TestLinks(links.stream)),
      ],
    );

    Future<void> open(WidgetTester tester, String link) async {
      links.add(Uri.parse(link));
      await tester.pumpAndSettle();
    }

    testWidgets('the reset link sets a new password, then sign-in', (
      tester,
    ) async {
      backend.on('POST /auth/reset-password', (_) => FakeResponse.ok(null));
      await pumpApp(tester);
      await open(tester, 'https://legalmate.vn/reset-password?token=abc123');
      expect(find.text('Create a new password'), findsOneWidget);

      // The same checks as the web: rules, then the confirmation.
      await tester.enterText(find.byKey(const Key('reset.password')), 'short');
      await tester.tap(find.byKey(const Key('reset.submit')));
      await tester.pumpAndSettle();
      expect(backend.requestsTo('POST /auth/reset-password'), isEmpty);

      await tester.enterText(
        find.byKey(const Key('reset.password')),
        'NewPass1!',
      );
      await tester.enterText(find.byKey(const Key('reset.confirm')), 'Other1!');
      await tester.tap(find.byKey(const Key('reset.submit')));
      await tester.pumpAndSettle();
      expect(find.text('Passwords do not match.'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('reset.confirm')),
        'NewPass1!',
      );
      await tester.tap(find.byKey(const Key('reset.submit')));
      // The answer, short of the delay before sign-in.
      for (var i = 0; i < 5; i++) {
        await tester.pump(const Duration(milliseconds: 20));
      }
      expect(backend.requestsTo('POST /auth/reset-password').single.data, {
        'token': 'abc123',
        'newPassword': 'NewPass1!',
      });
      expect(
        find.text(
          'Password reset successfully. Redirecting to the login page...',
        ),
        findsOneWidget,
      );

      await tester.pump(ResetPasswordScreen.doneDelay);
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('login.submit')), findsOneWidget);
    });

    testWidgets("a used or expired link shows the backend's message", (
      tester,
    ) async {
      backend.on(
        'POST /auth/reset-password',
        (_) => FakeResponse.error(400, 'Reset link is invalid or expired.'),
      );
      await pumpApp(tester);
      await open(tester, 'legalmate://reset-password?token=old');
      await tester.enterText(
        find.byKey(const Key('reset.password')),
        'NewPass1!',
      );
      await tester.enterText(
        find.byKey(const Key('reset.confirm')),
        'NewPass1!',
      );
      await tester.tap(find.byKey(const Key('reset.submit')));
      await tester.pumpAndSettle();
      expect(find.text('Reset link is invalid or expired.'), findsOneWidget);
      expect(find.byKey(const Key('reset.submit')), findsOneWidget);
    });

    testWidgets('a link without a token is refused before any request', (
      tester,
    ) async {
      await pumpApp(tester);
      await open(tester, 'https://legalmate.vn/reset-password');
      await tester.tap(find.byKey(const Key('reset.submit')));
      await tester.pumpAndSettle();
      expect(
        find.textContaining('This reset link is invalid.'),
        findsOneWidget,
      );
      expect(backend.requestsTo('POST /auth/reset-password'), isEmpty);
    });

    testWidgets('a signed-in lawyer can open the reset link too', (
      tester,
    ) async {
      signedInAs(backend, store, userJson(role: 'lawyer'));
      await pumpApp(tester);
      await open(tester, 'https://legalmate.vn/reset-password?token=abc');
      expect(find.text('Create a new password'), findsOneWidget);
    });

    testWidgets('the confirmation link ends on sign-in with a notice', (
      tester,
    ) async {
      await pumpApp(tester);
      await open(tester, 'https://legalmate.vn/login?verified=1');
      expect(
        find.text('Your email is confirmed. Please sign in.'),
        findsOneWidget,
      );
      // Back returns to where the app was.
      expect(find.byIcon(Icons.chevron_left_rounded), findsOneWidget);
    });

    testWidgets('the confirmation link is ignored when signed in', (
      tester,
    ) async {
      signedInAs(backend, store, userJson());
      await pumpApp(tester);
      await open(tester, 'https://legalmate.vn/login?verified=1');
      expect(find.byKey(const Key('login.submit')), findsNothing);
    });

    testWidgets('a top-up result link opens the result page', (tester) async {
      const code = 1792493859898123;
      backend.on(
        'GET /wallets/me/topups/$code',
        (_) => FakeResponse.ok(topupOrderJson(status: 'paid')),
      );
      signedInAs(backend, store, userJson());
      await pumpApp(tester);
      await open(tester, 'legalmate://topup-result/$code?code=00');
      expect(find.text('Top-up successful'), findsOneWidget);
      expect(find.text('$code'), findsOneWidget);
    });

    testWidgets('a link that launched the app waits for the session', (
      tester,
    ) async {
      const code = 1792493859898123;
      backend.on(
        'GET /wallets/me/topups/$code',
        (_) => FakeResponse.ok(topupOrderJson(status: 'paid')),
      );
      signedInAs(backend, store, userJson());
      // Sent before the app is built, as the plugin keeps the launch link
      // for the first listener.
      final launch = Stream.value(
        Uri.parse('https://legalmate.vn/wallet/topups/$code'),
      );
      await pumpTestApp(
        tester,
        backend,
        store,
        height: 1200,
        overrides: [deepLinksProvider.overrideWithValue(_TestLinks(launch))],
      );
      expect(find.text('Top-up successful'), findsOneWidget);
    });

    testWidgets('signed out, a top-up result asks to sign in', (tester) async {
      await pumpApp(tester);
      await open(tester, 'legalmate://topup-result/5');
      expect(find.byKey(const Key('login.submit')), findsOneWidget);
      expect(backend.requestsTo('GET /wallets/me/topups/5'), isEmpty);
    });
  });
}

class _TestLinks implements DeepLinks {
  _TestLinks(this.links);

  @override
  final Stream<Uri> links;
}
