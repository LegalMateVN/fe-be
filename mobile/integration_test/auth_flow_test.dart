import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/auth_state.dart';

import 'harness.dart';

// Runs on an emulator or phone against the real local backend (Keycloak
// included), with the demo data of `npm run seed:demo`:
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/auth_flow_test.dart \
//     --dart-define=API_BASE_URL=http://10.0.2.2:23000
//
// Screenshots land in build/screenshots/.
const client = demoClient;
const lawyer = demoLawyer;
const admin = ('admin@gmail.com', 'admin');

void main() {
  final harness = Harness(
    IntegrationTestWidgetsFlutterBinding.ensureInitialized(),
  );
  setUp(harness.resetPerTest);

  // Signed out, on the client home.
  Future<void> startApp(WidgetTester tester) => harness.start(tester);

  Future<void> signIn(
    WidgetTester tester,
    String email,
    String password,
  ) async {
    harness.container.read(routerProvider).push(Routes.login);
    await harness.settle(tester);
    await tester.enterText(find.byKey(const Key('login.email')), email);
    await tester.enterText(find.byKey(const Key('login.password')), password);
    await tester.testTextInput.receiveAction(TextInputAction.done);
    // Signed in, or the error shown.
    await harness.pumpUntil(
      tester,
      () =>
          harness.container.read(authControllerProvider) is SignedIn ||
          find.byKey(const Key('form.error')).evaluate().isNotEmpty,
    );
  }

  // To the end of a page, clear of the floating tab bar.
  Future<void> scrollToEnd(WidgetTester tester) async {
    await tester.drag(find.byType(ListView).first, const Offset(0, -1200));
    await harness.settle(tester);
  }

  testWidgets('a client signs in, refreshes, and logs out for real', (
    tester,
  ) async {
    await startApp(tester);
    await harness.screenshot(tester, '01-home-signed-out');

    await signIn(tester, client, demoPassword);
    expect(find.byKey(const Key('home.greeting')), findsOneWidget);
    await harness.screenshot(tester, '02-client-home');

    // A new access token from the refresh token the backend put in the
    // body (no Origin header).
    final session = harness.container.read(authSessionProvider);
    expect(await session.refresh(), isNotNull);

    await tester.tap(find.byKey(const Key('nav.Account')));
    await harness.settle(tester);
    expect(find.text(client), findsOneWidget);
    await harness.screenshot(tester, '03-client-account');

    await scrollToEnd(tester);
    await tester.tap(find.byKey(const Key('account.logout')));
    await harness.settle(tester);
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await harness.settle(tester);
    expect(harness.container.read(authControllerProvider), isA<SignedOut>());
  });

  testWidgets('a logged-out refresh token no longer works', (tester) async {
    await startApp(tester);
    await signIn(tester, client, demoPassword);
    final session = harness.container.read(authSessionProvider);
    final authService = harness.container.read(authServiceProvider);

    // Grabs the token, then ends the session on the backend the way another
    // logout would.
    final result = await authService.login(client, demoPassword);
    await authService.logout(result.refreshToken);
    await expectLater(
      authService.refresh(result.refreshToken),
      throwsA(anything),
    );
    // The app's own session is a different one and keeps working.
    expect(await session.refresh(), isNotNull);
  });

  testWidgets('a lawyer lands in the lawyer area', (tester) async {
    await startApp(tester);
    await signIn(tester, lawyer, demoPassword);

    expect(find.byKey(const Key('nav.Overview')), findsOneWidget);
    expect(find.byKey(const Key('nav.Home')), findsNothing);
    await harness.pumpUntil(
      tester,
      () => find.byKey(const Key('lawyer.verification')).evaluate().isNotEmpty,
    );
    await harness.screenshot(tester, '04-lawyer-area');

    await tester.tap(find.byKey(const Key('nav.Account')));
    await harness.settle(tester);
    expect(find.text(lawyer), findsOneWidget);
    await harness.screenshot(tester, '05-lawyer-account');
  });

  testWidgets('an admin is sent to the web', (tester) async {
    await startApp(tester);
    await signIn(tester, admin.$1, admin.$2);

    expect(harness.container.read(authControllerProvider), isA<SignedOut>());
    expect(find.textContaining('/admin/login'), findsOneWidget);
    await harness.screenshot(tester, '06-admin-refused');
  });

  testWidgets('a wrong password shows the backend message', (tester) async {
    await startApp(tester);
    await signIn(tester, client, 'Wrong@123');

    expect(harness.container.read(authControllerProvider), isA<SignedOut>());
    expect(find.byKey(const Key('form.error')), findsOneWidget);
    await harness.screenshot(tester, '07-wrong-password');
  });

  testWidgets('the register form', (tester) async {
    await startApp(tester);
    harness.container.read(routerProvider).push(Routes.register);
    await harness.settle(tester);
    await tester.enterText(find.byKey(const Key('register.password')), 'abc1');
    await tester.tap(find.byKey(const Key('register.submit')));
    await harness.settle(tester);
    await harness.screenshot(tester, '08-register-validation');
  });
}
