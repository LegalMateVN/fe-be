import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/app.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/auth_state.dart';

// Runs on an emulator or phone against the real local backend (Keycloak
// included), with the demo data of `npm run seed:demo`:
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/auth_flow_test.dart \
//     --dart-define=API_BASE_URL=http://10.0.2.2:23000
//
// Screenshots land in build/screenshots/.
const demoPassword = 'Demo@123';
const client = 'client01@demo.legalmate.vn';
const lawyer = 'nguyen.minh.tuan@demo.legalmate.vn';
const admin = ('admin@gmail.com', 'admin');

void main() {
  final binding = IntegrationTestWidgetsFlutterBinding.ensureInitialized();
  late ProviderContainer container;

  // Reset by each test: the conversion doesn't outlive it.
  var surfaceConverted = false;
  setUp(() => surfaceConverted = false);

  // Android draws on a surface the driver can't read: converted once (it
  // takes a frame to apply), then each screenshot is a plain capture.
  Future<void> screenshot(WidgetTester tester, String name) async {
    if (Platform.isAndroid && !surfaceConverted) {
      await binding.convertFlutterSurfaceToImage();
      await tester.pump();
      surfaceConverted = true;
    }
    await binding.takeScreenshot(name);
  }

  // Lets animations finish. Not pumpAndSettle: a spinner would keep it
  // pumping.
  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 250));
    }
  }

  // Pumps until `done` (a real request has answered), at most 30 seconds:
  // Keycloak on the emulator's host takes a moment.
  Future<void> pumpUntil(WidgetTester tester, bool Function() done) async {
    final deadline = DateTime.now().add(const Duration(seconds: 30));
    while (!done() && DateTime.now().isBefore(deadline)) {
      await tester.pump(const Duration(milliseconds: 250));
    }
    await settle(tester);
  }

  bool restored() => container.read(authControllerProvider) is! AuthRestoring;

  Future<void> startApp(WidgetTester tester) async {
    container = ProviderContainer();
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const LegalMateApp(),
      ),
    );
    await pumpUntil(tester, restored);
    // A session left by an earlier test.
    if (container.read(authControllerProvider) is SignedIn) {
      await container.read(authControllerProvider.notifier).logout();
      // A lawyer signing out lands on the sign-in screen.
      container.read(routerProvider).go(Routes.home);
      await settle(tester);
    }
  }

  Future<void> signIn(
    WidgetTester tester,
    String email,
    String password,
  ) async {
    container.read(routerProvider).push(Routes.login);
    await settle(tester);
    await tester.enterText(find.byKey(const Key('login.email')), email);
    await tester.enterText(find.byKey(const Key('login.password')), password);
    await tester.testTextInput.receiveAction(TextInputAction.done);
    // Signed in, or the error shown.
    await pumpUntil(
      tester,
      () =>
          container.read(authControllerProvider) is SignedIn ||
          find.byKey(const Key('form.error')).evaluate().isNotEmpty,
    );
  }

  // To the end of a page, clear of the floating tab bar.
  Future<void> scrollToEnd(WidgetTester tester) async {
    await tester.drag(find.byType(ListView).first, const Offset(0, -1200));
    await settle(tester);
  }

  testWidgets('a client signs in, refreshes, and logs out for real', (
    tester,
  ) async {
    await startApp(tester);
    await screenshot(tester, '01-home-signed-out');

    await signIn(tester, client, demoPassword);
    expect(find.byKey(const Key('home.greeting')), findsOneWidget);
    await screenshot(tester, '02-client-home');

    // A new access token from the refresh token the backend put in the
    // body (no Origin header).
    final session = container.read(authSessionProvider);
    expect(await session.refresh(), isNotNull);

    await tester.tap(find.byKey(const Key('nav.Account')));
    await settle(tester);
    expect(find.text(client), findsOneWidget);
    await screenshot(tester, '03-client-account');

    await scrollToEnd(tester);
    await tester.tap(find.byKey(const Key('account.logout')));
    await settle(tester);
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await settle(tester);
    expect(container.read(authControllerProvider), isA<SignedOut>());
  });

  testWidgets('a logged-out refresh token no longer works', (tester) async {
    await startApp(tester);
    await signIn(tester, client, demoPassword);
    final session = container.read(authSessionProvider);
    final authService = container.read(authServiceProvider);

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
    await pumpUntil(
      tester,
      () => find.byKey(const Key('lawyer.verification')).evaluate().isNotEmpty,
    );
    await screenshot(tester, '04-lawyer-area');

    await tester.tap(find.byKey(const Key('nav.Account')));
    await settle(tester);
    expect(find.text(lawyer), findsOneWidget);
    await screenshot(tester, '05-lawyer-account');
  });

  testWidgets('an admin is sent to the web', (tester) async {
    await startApp(tester);
    await signIn(tester, admin.$1, admin.$2);

    expect(container.read(authControllerProvider), isA<SignedOut>());
    expect(find.textContaining('/admin/login'), findsOneWidget);
    await screenshot(tester, '06-admin-refused');
  });

  testWidgets('a wrong password shows the backend message', (tester) async {
    await startApp(tester);
    await signIn(tester, client, 'Wrong@123');

    expect(container.read(authControllerProvider), isA<SignedOut>());
    expect(find.byKey(const Key('form.error')), findsOneWidget);
    await screenshot(tester, '07-wrong-password');
  });

  testWidgets('the register form', (tester) async {
    await startApp(tester);
    container.read(routerProvider).push(Routes.register);
    await settle(tester);
    await tester.enterText(find.byKey(const Key('register.password')), 'abc1');
    await tester.tap(find.byKey(const Key('register.submit')));
    await settle(tester);
    await screenshot(tester, '08-register-validation');
  });
}
