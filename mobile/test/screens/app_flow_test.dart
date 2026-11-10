import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/app.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/services/session_store.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// The whole app on a fake backend. The test device speaks English, so the
// app does too.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  setUp(() {
    backend = FakeBackend()
      ..on('POST /auth/logout', (_) => FakeResponse.ok(null));
    stubCatalog(backend);
    store = MemorySessionStore();
  });

  Future<void> pumpApp(WidgetTester tester) async {
    // A Pixel 6 sized screen.
    tester.view
      ..physicalSize = const Size(1080, 2400)
      ..devicePixelRatio = 2.625;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: testOverrides(backend, store),
        child: const LegalMateApp(),
      ),
    );
    await tester.pumpAndSettle();
  }

  Future<void> signIn(WidgetTester tester, String email) async {
    await tester.tap(find.byKey(const Key('home.signIn')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('login.email')), email);
    await tester.enterText(
      find.descendant(
        of: find.byKey(const Key('login.password')),
        matching: find.byType(EditableText),
      ),
      'Demo@123',
    );
    await tester.tap(find.byKey(const Key('login.submit')));
    await tester.pumpAndSettle();
  }

  void loginAnswers(Map<String, dynamic> user) => backend.on(
    'POST /auth/login',
    (_) => FakeResponse.ok(sessionJson(user: user)),
  );

  testWidgets('signed out, the app opens on the public client home', (
    tester,
  ) async {
    await pumpApp(tester);

    expect(find.text('Legal advice from verified lawyers'), findsOneWidget);
    expect(find.text('Home'), findsOneWidget);
    expect(find.text('Earnings'), findsNothing);

    await tester.tap(find.text('Appointments'));
    await tester.pumpAndSettle();
    expect(find.text('Sign in to see this section.'), findsOneWidget);
  });

  testWidgets('the sign-in form checks its fields before calling the backend', (
    tester,
  ) async {
    await pumpApp(tester);
    await tester.tap(find.byKey(const Key('home.signIn')));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('login.email')),
      'not-an-email',
    );
    await tester.tap(find.byKey(const Key('login.submit')));
    await tester.pumpAndSettle();

    expect(find.text('Invalid email format'), findsOneWidget);
    expect(find.text('Password is required'), findsOneWidget);
    expect(backend.requestsTo('POST /auth/login'), isEmpty);
  });

  testWidgets('a client signs in to the client area, then logs out', (
    tester,
  ) async {
    loginAnswers(userJson(name: 'Nguyen Van A'));
    await pumpApp(tester);

    await signIn(tester, 'client01@demo.legalmate.vn');

    expect(find.byKey(const Key('home.greeting')), findsOneWidget);
    expect(find.text('Hello, Nguyen Van A'), findsOneWidget);

    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    expect(find.text('client@example.com'), findsOneWidget);

    await tester.tap(find.byKey(const Key('account.logout')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.confirmLogout')));
    await tester.pumpAndSettle();

    expect(backend.requestsTo('POST /auth/logout'), hasLength(1));
    expect(store.session, isNull);
    expect(find.text('Sign in to see this section.'), findsOneWidget);
  });

  testWidgets('a lawyer signs in to the lawyer area only', (tester) async {
    loginAnswers(userJson(name: 'Luat Su B', role: 'lawyer'));
    await pumpApp(tester);

    await signIn(tester, 'nguyen.minh.tuan@demo.legalmate.vn');

    expect(find.text('Earnings'), findsOneWidget);
    expect(find.text('Messages'), findsOneWidget);
    expect(find.text('Home'), findsNothing);

    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    expect(find.text('Lawyer area'), findsOneWidget);
    expect(find.text('Luat Su B'), findsOneWidget);
  });

  testWidgets('an admin is told to use the web and gets no session', (
    tester,
  ) async {
    loginAnswers(userJson(role: 'admin'));
    await pumpApp(tester);

    await signIn(tester, 'admin@gmail.com');

    expect(
      find.textContaining("Admin accounts can't be used in the app"),
      findsOneWidget,
    );
    expect(backend.requestsTo('POST /auth/logout'), hasLength(1));
    expect(store.session, isNull);
  });

  testWidgets('email not confirmed: offers to send the email again', (
    tester,
  ) async {
    backend
      ..on(
        'POST /auth/login',
        (_) => FakeResponse.error(403, 'Please confirm your email first', {
          'reason': 'emailNotVerified',
        }),
      )
      ..on(
        'POST /auth/resend-verification',
        (_) =>
            FakeResponse.ok(null, message: 'If the account exists, we sent it'),
      );
    await pumpApp(tester);
    await signIn(tester, 'new@example.com');

    expect(find.text('Please confirm your email first'), findsOneWidget);
    await tester.ensureVisible(find.text('Send the confirmation email again'));
    await tester.tap(find.text('Send the confirmation email again'));
    for (var i = 0; i < 5; i++) {
      await tester.pump(const Duration(milliseconds: 100));
    }

    expect(backend.requestsTo('POST /auth/resend-verification').single.data, {
      'email': 'new@example.com',
    });
    expect(find.text('If the account exists, we sent it'), findsOneWidget);
    expect(find.text('Send again in 60s'), findsOneWidget);
    // Lets the cooldown timer run out before the test ends.
    await tester.pump(const Duration(seconds: 61));
  });

  testWidgets('a saved lawyer session reopens straight in the lawyer area', (
    tester,
  ) async {
    store.session = StoredSession(
      refreshToken: 'refresh-0',
      user: AuthUser.fromJson(userJson(role: 'lawyer')),
    );
    backend.on(
      'POST /auth/refresh',
      (_) => FakeResponse.ok(sessionJson(user: userJson(role: 'lawyer'))),
    );

    await pumpApp(tester);

    expect(find.text('Earnings'), findsOneWidget);
    expect(backend.requestsTo('POST /auth/refresh'), hasLength(1));
  });

  testWidgets('a client registers and is asked to check the email', (
    tester,
  ) async {
    backend.on(
      'POST /auth/register-lawyer',
      (request) => FakeResponse.ok(userJson(role: 'lawyer')),
    );
    await pumpApp(tester);
    await tester.tap(find.byKey(const Key('home.signIn')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Register'));
    await tester.pumpAndSettle();

    await tester.tap(find.text('Lawyer'));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('register.name')),
      'Tran Van C',
    );
    await tester.enterText(
      find.byKey(const Key('register.email')),
      'tran.van.c@example.com',
    );
    await tester.enterText(
      find.byKey(const Key('register.phone')),
      '0912345678',
    );
    await tester.ensureVisible(find.byKey(const Key('register.dateOfBirth')));
    await tester.tap(find.byKey(const Key('register.dateOfBirth')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('15'));
    await tester.tap(find.text('OK'));
    await tester.pumpAndSettle();
    for (final key in ['register.password', 'register.confirmPassword']) {
      await tester.enterText(
        find.descendant(
          of: find.byKey(Key(key)),
          matching: find.byType(EditableText),
        ),
        'Demo@123',
      );
    }
    await tester.ensureVisible(find.byKey(const Key('register.submit')));
    await tester.tap(find.byKey(const Key('register.submit')));
    await tester.pumpAndSettle();

    final body =
        backend.requestsTo('POST /auth/register-lawyer').single.data
            as Map<String, dynamic>;
    expect(body['email'], 'tran.van.c@example.com');
    expect(body['dateOfBirth'], matches(RegExp(r'^\d{4}-\d{2}-15$')));
    expect(find.text('Check your email'), findsOneWidget);
    await tester.pump(const Duration(seconds: 61));
  });
}
