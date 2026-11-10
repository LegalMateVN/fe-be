import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/app.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:legalmate/services/core/session_store.dart';
import 'package:legalmate/state/auth_state.dart';

import 'fakes.dart';

// A ProviderContainer whose Dio talks to `backend` and whose secure storage
// is in memory.
ProviderContainer testContainer(FakeBackend backend, SessionStore store) =>
    ProviderContainer(overrides: testOverrides(backend, store));

List<Override> testOverrides(FakeBackend backend, SessionStore store) => [
  apiClientProvider.overrideWithValue(fakeDio(backend)),
  sessionStoreProvider.overrideWithValue(store),
];

// The whole app on a fake backend, on a phone-sized screen (`height` in
// logical pixels; tall ones show whole pages without scrolling).
Future<void> pumpTestApp(
  WidgetTester tester,
  FakeBackend backend,
  SessionStore store, {
  double height = 914,
}) async {
  final ratio = tester.view.devicePixelRatio;
  tester.view.physicalSize = Size(411 * ratio, height * ratio);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: testOverrides(backend, store),
      child: const LegalMateApp(),
    ),
  );
  await tester.pumpAndSettle();
}
