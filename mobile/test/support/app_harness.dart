import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_riverpod/misc.dart';
import 'package:legalmate/services/session_store.dart';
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
