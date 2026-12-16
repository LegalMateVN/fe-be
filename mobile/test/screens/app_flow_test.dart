import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/services/core/session_store.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// Sign-in, sign-up and the role areas on a fake backend. The test device
// speaks English, so the app does too.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  setUp(() {
    backend = FakeBackend()
      ..on('POST /auth/logout', (_) => FakeResponse.ok(null));
    stubCatalog(backend);
    store = MemorySessionStore();
  });

  Future<void> pumpApp(WidgetTester tester) =>
      pumpTestApp(tester, backend, store);

  // Through the Account tab's sign-in prompt.
  Future<void> openLogin(WidgetTester tester) async {
    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('prompt.signIn')));
    await tester.pumpAndSettle();
  }

  Future<void> submitLogin(WidgetTester tester) async {
    await tester.ensureVisible(find.byKey(const Key('login.submit')));
    await tester.tap(find.byKey(const Key('login.submit')));
    await tester.pumpAndSettle();
  }

  Future<void> signIn(WidgetTester tester, String email) async {
    await openLogin(tester);
    await tester.enterText(find.byKey(const Key('login.email')), email);
    await tester.enterText(find.byKey(const Key('login.password')), 'Demo@123');
    await submitLogin(tester);
  }

  void loginAnswers(Map<String, dynamic> user) => backend.on(
    'POST /auth/login',
    (_) => FakeResponse.ok(sessionJson(user: user)),
  );

  testWidgets('signed out, the app opens on the public client home', (
    tester,
  ) async {
    await pumpApp(tester);

    expect(find.text('Legal advice\nin one tap'), findsOneWidget);
    expect(find.byKey(const Key('nav.Home')), findsOneWidget);
    expect(find.byKey(const Key('nav.Earnings')), findsNothing);

    await tester.tap(find.byKey(const Key('nav.Bookings')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('prompt.signIn')), findsOneWidget);
  });

  testWidgets('the sign-in form checks its fields before calling the backend', (
    tester,
  ) async {
    await pumpApp(tester);
    await openLogin(tester);

    await tester.enterText(
      find.byKey(const Key('login.email')),
      'not-an-email',
    );
    await submitLogin(tester);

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

    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
    expect(find.text('client@example.com'), findsOneWidget);
    expect(find.text('NGUYEN VAN A'), findsOneWidget);

    // To the end of the page, clear of the floating tab bar.
    await tester.drag(find.byType(ListView).first, const Offset(0, -800));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.logout')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await tester.pumpAndSettle();

    expect(backend.requestsTo('POST /auth/logout'), hasLength(1));
    expect(store.session, isNull);
    expect(find.byKey(const Key('prompt.signIn')), findsOneWidget);
  });

  testWidgets('a lawyer signs in to the lawyer area only', (tester) async {
    loginAnswers(userJson(name: 'Luat Su B', role: 'lawyer'));
    await pumpApp(tester);

    await signIn(tester, 'nguyen.minh.tuan@demo.legalmate.vn');

    expect(find.byKey(const Key('nav.Overview')), findsOneWidget);
    expect(find.byKey(const Key('nav.Earnings')), findsOneWidget);
    expect(find.byKey(const Key('nav.Home')), findsNothing);
    expect(find.text('Hello, Luat Su B'), findsOneWidget);

    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
    expect(find.text('LUAT SU B'), findsOneWidget);
  });

  testWidgets(
    'an admin is told the account or password is wrong and gets no session',
    (tester) async {
      loginAnswers(userJson(role: 'admin'));
      await pumpApp(tester);

      await signIn(tester, 'admin@gmail.com');

      expect(find.text('Incorrect account or password'), findsOneWidget);
      expect(find.textContaining('/admin/login'), findsNothing);
      expect(backend.requestsTo('POST /auth/logout'), hasLength(1));
      expect(store.session, isNull);
    },
  );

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
    await tester.ensureVisible(find.byKey(const Key('verify.resend')));
    await tester.tap(find.byKey(const Key('verify.resend')));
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

    expect(find.byKey(const Key('nav.Overview')), findsOneWidget);
    expect(backend.requestsTo('POST /auth/refresh'), hasLength(1));
  });

  testWidgets('a lawyer registers, the password checklist fills in', (
    tester,
  ) async {
    backend.on(
      'POST /auth/register-lawyer',
      (request) => FakeResponse.ok(userJson(role: 'lawyer')),
    );
    await pumpApp(tester);
    await openLogin(tester);
    await tester.ensureVisible(find.byKey(const Key('login.register')));
    await tester.tap(find.byKey(const Key('login.register')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('segment.UserRole.lawyer')));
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

    expect(find.byKey(const Key('rule.length.false')), findsOneWidget);
    await tester.enterText(
      find.byKey(const Key('register.password')),
      'Demo@123',
    );
    await tester.enterText(
      find.byKey(const Key('register.confirmPassword')),
      'Demo@123',
    );
    await tester.pump();
    // The five rules of the checklist are met.
    for (final rule in [
      'length',
      'lowercase',
      'uppercase',
      'digit',
      'special',
    ]) {
      expect(find.byKey(Key('rule.$rule.true')), findsOneWidget);
    }

    // Not ticked: nothing is sent, and the form says why. A lawyer is
    // also shown the rules for lawyers.
    await tester.ensureVisible(find.byKey(const Key('register.acceptTerms')));
    expect(
      find.textContaining('Rules for Lawyers', findRichText: true),
      findsOneWidget,
    );
    await tester.tap(find.byKey(const Key('register.submit')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('register.acceptTermsError')), findsOneWidget);
    expect(backend.requestsTo('POST /auth/register-lawyer'), isEmpty);

    await tester.ensureVisible(find.byKey(const Key('register.acceptTerms')));
    await tester.tap(find.byKey(const Key('register.acceptTerms')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('register.submit')));
    await tester.pumpAndSettle();

    final body =
        backend.requestsTo('POST /auth/register-lawyer').single.data
            as Map<String, dynamic>;
    expect(body['email'], 'tran.van.c@example.com');
    expect(body['acceptTerms'], isTrue);
    expect(body['dateOfBirth'], matches(RegExp(r'^\d{4}-\d{2}-15$')));
    expect(find.text('Check your email'), findsOneWidget);
    await tester.pump(const Duration(seconds: 61));
  });
}
