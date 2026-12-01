import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/app.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/auth_state.dart';
import 'package:legalmate/state/preferences_state.dart';
import 'package:shared_preferences/shared_preferences.dart';

const demoClient = 'client01@demo.legalmate.vn';
const demoLawyer = 'nguyen.minh.tuan@demo.legalmate.vn';
// Hùng's workstream (wallet, messages, calls) books and pays as another
// client so emulator runs of the two workstreams on one backend never
// share bookings or a wallet (mobile-app.md §11.5). Its lawyer is picked by
// that workstream's tests; Hoàng's keep demoClient and demoLawyer.
const demoClientB = 'client02@demo.legalmate.vn';
const demoPassword = 'Demo@123';

// Shared steps of the emulator tests: start the real app, sign in, wait
// for real requests, take screenshots (saved by test_driver to
// build/screenshots/).
class Harness {
  Harness(this.binding);

  final IntegrationTestWidgetsFlutterBinding binding;
  late ProviderContainer container;
  var _surfaceConverted = false;

  void resetPerTest() => _surfaceConverted = false;

  Future<void> screenshot(WidgetTester tester, String name) async {
    if (Platform.isAndroid && !_surfaceConverted) {
      await binding.convertFlutterSurfaceToImage();
      await tester.pump();
      _surfaceConverted = true;
    }
    await binding.takeScreenshot(name);
  }

  // Lets animations finish (pumpAndSettle would spin on a spinner).
  Future<void> settle(WidgetTester tester) async {
    for (var i = 0; i < 6; i++) {
      await tester.pump(const Duration(milliseconds: 250));
    }
  }

  // Pumps until `done` (a real request has answered), at most `timeout`.
  Future<void> pumpUntil(
    WidgetTester tester,
    bool Function() done, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    final deadline = DateTime.now().add(timeout);
    while (!done() && DateTime.now().isBefore(deadline)) {
      await tester.pump(const Duration(milliseconds: 250));
    }
    await settle(tester);
  }

  // The app on the home of `email`'s area, or signed out when null.
  Future<void> start(WidgetTester tester, {String? email}) async {
    final preferences = await SharedPreferences.getInstance();
    await preferences.clear();
    container = ProviderContainer(
      overrides: [sharedPreferencesProvider.overrideWithValue(preferences)],
    );
    addTearDown(container.dispose);
    await tester.pumpWidget(
      UncontrolledProviderScope(
        container: container,
        child: const LegalMateApp(),
      ),
    );
    await pumpUntil(
      tester,
      () => container.read(authControllerProvider) is! AuthRestoring,
    );
    final auth = container.read(authControllerProvider);
    if (auth is SignedIn && auth.user.email != email) {
      await container.read(authControllerProvider.notifier).logout();
    }
    if (email != null && container.read(authControllerProvider) is! SignedIn) {
      await container
          .read(authControllerProvider.notifier)
          .login(email, demoPassword);
    }
    container.read(routerProvider).go(Routes.home);
    await settle(tester);
  }

  Future<void> push(WidgetTester tester, String location) async {
    container.read(routerProvider).push(location);
    await settle(tester);
  }

  bool shows(Key key) => find.byKey(key).evaluate().isNotEmpty;
}
