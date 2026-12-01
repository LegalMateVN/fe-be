import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/auth_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';
import '../support/fakes_google.dart';

// Sign in with Google from the app (keycloak-auth.md, "Đăng nhập bằng
// Google"), and the account screens of an account made through Google, on
// a fake backend. The test device speaks English.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late FakeGoogleSignInBrowser browser;

  setUp(() {
    backend = FakeBackend()
      ..on('POST /auth/logout', (_) => FakeResponse.ok(null))
      ..on('GET /auth/google', (_) => FakeResponse.ok(googleConfigJson))
      ..on('POST /auth/google', (_) => FakeResponse.ok(sessionJson()))
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /users/deletion-policy',
        (_) => FakeResponse.ok({'graceDays': 14}),
      );
    stubCatalog(backend);
    store = MemorySessionStore();
    browser = FakeGoogleSignInBrowser.signsIn();
  });

  Future<void> pumpApp(WidgetTester tester, {double height = 1400}) =>
      pumpTestApp(
        tester,
        backend,
        store,
        height: height,
        overrides: [googleSignInBrowserProvider.overrideWithValue(browser)],
      );

  Future<void> openLogin(WidgetTester tester) async {
    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('prompt.signIn')));
    await tester.pumpAndSettle();
  }

  Future<void> tapGoogle(WidgetTester tester) async {
    await tester.ensureVisible(find.byKey(const Key('google.continue')));
    await tester.tap(find.byKey(const Key('google.continue')));
    await tester.pumpAndSettle();
  }

  group('sign-in screen', () {
    testWidgets('continues with Google into the client area', (tester) async {
      await pumpApp(tester);
      await openLogin(tester);

      expect(
        find.textContaining('By continuing with Google you agree to the'),
        findsOneWidget,
      );
      await tapGoogle(tester);

      expect(browser.opened, hasLength(1));
      expect(backend.requestsTo('POST /auth/google'), hasLength(1));
      expect(find.byKey(const Key('home.greeting')), findsOneWidget);
      expect(store.session?.refreshToken, 'refresh-1');
    });

    testWidgets('no button while Google is off', (tester) async {
      backend.on(
        'GET /auth/google',
        (_) => FakeResponse.ok({...googleConfigJson, 'enabled': false}),
      );
      await pumpApp(tester);
      await openLogin(tester);

      expect(find.byKey(const Key('google.continue')), findsNothing);
      expect(find.byKey(const Key('login.submit')), findsOneWidget);
    });

    testWidgets('closing the browser leaves the screen as it was', (
      tester,
    ) async {
      browser.answer = (_) => null;
      await pumpApp(tester);
      await openLogin(tester);
      await tapGoogle(tester);

      expect(backend.requestsTo('POST /auth/google'), isEmpty);
      expect(find.byKey(const Key('login.submit')), findsOneWidget);
      expect(find.byType(SnackBar), findsNothing);
    });

    testWidgets("a lawyer's account is told to use the password", (
      tester,
    ) async {
      backend.on(
        'POST /auth/google',
        (_) => FakeResponse.error(403, 'Use the lawyer sign-in page', {
          'accountRole': 'lawyer',
        }),
      );
      await pumpApp(tester);
      await openLogin(tester);
      await tapGoogle(tester);

      expect(
        find.text('Lawyer accounts sign in with email and password.'),
        findsOneWidget,
      );
      expect(store.session, isNull);
    });

    testWidgets('the sign-up screen offers Google to clients only', (
      tester,
    ) async {
      await pumpApp(tester);
      await openLogin(tester);
      await tester.ensureVisible(find.byKey(const Key('login.register')));
      await tester.tap(find.byKey(const Key('login.register')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('google.continue')), findsOneWidget);
      await tester.tap(find.text('Lawyer'));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('google.continue')), findsNothing);
    });
  });

  group('an account made through Google', () {
    final me = {
      ...userJson(name: 'Tran Thi G', email: 'g@gmail.com'),
      'phone': null,
      'dateOfBirth': null,
      'isActive': true,
      'avatarUrl': null,
      'created_At': '2026-11-27T06:17:03.445Z',
    };

    setUp(() {
      signedInAs(backend, store, userJson(email: 'g@gmail.com'));
      backend
        ..on('GET /users/me', (_) => FakeResponse.ok(me))
        ..on(
          'GET /users/me/sign-in-methods',
          (_) => FakeResponse.ok({'password': false, 'google': true}),
        );
    });

    Future<void> openAccount(WidgetTester tester) async {
      await pumpApp(tester, height: 2000);
      await tester.tap(find.byKey(const Key('nav.Account')));
      await tester.pumpAndSettle();
    }

    testWidgets('sets a password by email instead of changing one', (
      tester,
    ) async {
      backend.on(
        'POST /auth/forgot-password',
        (_) => FakeResponse.ok(null, message: 'Check your email'),
      );
      await openAccount(tester);

      expect(find.text('Change password'), findsNothing);
      await tester.tap(find.byKey(const Key('account.setPassword')));
      await tester.pumpAndSettle();
      expect(find.textContaining('g@gmail.com'), findsWidgets);
      await tester.tap(find.byKey(const Key('dialog.confirm')));
      await tester.pumpAndSettle();

      expect(backend.requestsTo('POST /auth/forgot-password').single.data, {
        'email': 'g@gmail.com',
      });
      expect(find.text('Check your email'), findsOneWidget);
    });

    testWidgets("can't unlink Google without a password", (tester) async {
      await openAccount(tester);

      expect(find.text('Linked'), findsOneWidget);
      await tester.tap(find.byKey(const Key('account.google')));
      await tester.pumpAndSettle();

      expect(
        find.textContaining('Set a password before unlinking Google'),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('dialog.close')));
      await tester.pumpAndSettle();
      expect(
        backend.requestsTo('DELETE /users/me/sign-in-methods/google'),
        isEmpty,
      );
    });

    testWidgets('deletes the account with the mailed code', (tester) async {
      backend
        ..on(
          'POST /users/me/deletion-code',
          (_) => FakeResponse.ok({
            'sentTo': 'g***@gmail.com',
            'expiresAt': '2026-11-27T07:00:00Z',
          }),
        )
        ..on('DELETE /users/me', (_) => FakeResponse.ok(null));
      await openAccount(tester);
      await tester.ensureVisible(find.byKey(const Key('account.delete')));
      await tester.tap(find.byKey(const Key('account.delete')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('delete.password')), findsNothing);
      await tester.tap(find.byKey(const Key('delete.reason.no_longer_needed')));
      await tester.tap(find.byKey(const Key('delete.submit')));
      await tester.pumpAndSettle();
      expect(find.text('Please enter the 6-digit code.'), findsOneWidget);

      await tester.tap(find.byKey(const Key('delete.sendCode')));
      await tester.pumpAndSettle();
      expect(find.textContaining('g***@gmail.com'), findsOneWidget);
      await tester.enterText(find.byKey(const Key('delete.code')), '123456');
      await tester.tap(find.byKey(const Key('delete.submit')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('dialog.confirm')));
      await tester.pumpAndSettle();

      expect(backend.requestsTo('DELETE /users/me').single.data, {
        'code': '123456',
        'reason': 'no_longer_needed',
      });
      expect(store.session, isNull);
    });

    testWidgets('saves the profile without a phone or a birth date', (
      tester,
    ) async {
      backend.on(
        'PATCH /users/me',
        (request) => FakeResponse.ok({...me, ...(request.data as Map)}),
      );
      await openAccount(tester);
      await tester.tap(find.text('Personal details'));
      await tester.pumpAndSettle();

      await tester.enterText(find.byKey(const Key('profile.name')), 'Tran G');
      await tester.tap(find.byKey(const Key('profile.save')));
      await tester.pumpAndSettle();

      expect(backend.requestsTo('PATCH /users/me').single.data, {
        'name': 'Tran G',
      });
      expect(find.text('Information updated successfully.'), findsOneWidget);
    });
  });

  testWidgets('a linked account with a password unlinks after a confirmation', (
    tester,
  ) async {
    signedInAs(backend, store, userJson());
    var linked = true;
    backend
      ..on(
        'GET /users/me/sign-in-methods',
        (_) => FakeResponse.ok({'password': true, 'google': linked}),
      )
      ..on('DELETE /users/me/sign-in-methods/google', (_) {
        linked = false;
        return FakeResponse.ok(null, message: 'Google is no longer linked');
      });
    await pumpApp(tester, height: 2000);
    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();

    expect(find.text('Change password'), findsOneWidget);
    await tester.tap(find.byKey(const Key('account.google')));
    await tester.pumpAndSettle();
    expect(find.text('Unlink Google?'), findsOneWidget);
    await tester.tap(find.text('Cancel'));
    await tester.pumpAndSettle();
    expect(
      backend.requestsTo('DELETE /users/me/sign-in-methods/google'),
      isEmpty,
    );

    await tester.tap(find.byKey(const Key('account.google')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await tester.pumpAndSettle();

    expect(
      backend.requestsTo('DELETE /users/me/sign-in-methods/google'),
      hasLength(1),
    );
    expect(find.text('Not linked'), findsOneWidget);
  });
}
