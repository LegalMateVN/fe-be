import 'dart:async';

import 'package:flutter_test/flutter_test.dart';

import 'support/app_harness.dart';

// Every test starts with empty device preferences (settings, thinking
// level).
Future<void> testExecutable(FutureOr<void> Function() testMain) async {
  setUp(resetTestPreferences);
  await testMain();
}
