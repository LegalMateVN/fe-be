import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/app.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:legalmate/services/core/session_store.dart';
import 'package:legalmate/state/auth_state.dart';
import 'package:legalmate/state/preferences_state.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'fakes.dart';

// A ProviderContainer whose Dio talks to `backend` and whose secure storage
// is in memory.
ProviderContainer testContainer(FakeBackend backend, SessionStore store) =>
    ProviderContainer(overrides: testOverrides(backend, store));

List<Override> testOverrides(
  FakeBackend backend,
  SessionStore store, {
  SharedPreferences? preferences,
}) => [
  apiClientProvider.overrideWithValue(fakeDio(backend)),
  sessionStoreProvider.overrideWithValue(store),
  sharedPreferencesProvider.overrideWithValue(
    preferences ?? _emptyPreferences!,
  ),
];

SharedPreferences? _emptyPreferences;

// Call in setUp (or setUpAll) of tests that build providers: an empty
// in-memory preferences store.
Future<void> resetTestPreferences([
  Map<String, Object> values = const {},
]) async {
  SharedPreferences.setMockInitialValues(values);
  _emptyPreferences = await SharedPreferences.getInstance();
}

// The whole app on a fake backend, on a phone-sized screen (`height` in
// logical pixels; tall ones show whole pages without scrolling).
Future<void> pumpTestApp(
  WidgetTester tester,
  FakeBackend backend,
  SessionStore store, {
  double height = 914,
  List<Override> overrides = const [],
}) async {
  final ratio = tester.view.devicePixelRatio;
  tester.view.physicalSize = Size(411 * ratio, height * ratio);
  addTearDown(tester.view.reset);
  await tester.pumpWidget(
    ProviderScope(
      overrides: [...testOverrides(backend, store), ...overrides],
      child: const LegalMateApp(),
    ),
  );
  await tester.pumpAndSettle();
}

// Starts signed in as `user` (a saved session the fake backend refreshes).
void signedInAs(
  FakeBackend backend,
  MemorySessionStore store,
  Map<String, dynamic> user,
) {
  store.session = StoredSession(
    refreshToken: 'refresh-0',
    user: AuthUser.fromJson(user),
  );
  backend.on(
    'POST /auth/refresh',
    (_) => FakeResponse.ok(sessionJson(user: user)),
  );
}
