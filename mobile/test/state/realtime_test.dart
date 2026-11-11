import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/auth_state.dart';
import 'package:legalmate/state/realtime_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// The device's realtime registration (step 6, polling until Agora RTM).
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late ProviderContainer container;

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend()
      ..on(
        'POST /realtime/devices',
        (_) => FakeResponse.ok({
          'realtimeEnabled': false,
          'pollIntervalMs': 20,
          'heartbeatIntervalMs': 30,
        }),
      )
      ..on('DELETE /realtime/devices/*', (_) => const FakeResponse(204))
      ..on('POST /auth/logout', (_) => FakeResponse.ok(null));
    store = MemorySessionStore();
  });

  tearDown(() => container.dispose());

  Future<void> start(String role) async {
    signedInAs(backend, store, userJson(role: role));
    container = testContainer(backend, store);
    container.read(authControllerProvider);
    await pumpEventQueue();
    container.listen(realtimeProvider, (_, _) {});
    await pumpEventQueue();
  }

  test('registers, heartbeats and polls while signed in', () async {
    await start('lawyer');
    final registrations = backend.requestsTo('POST /realtime/devices');
    expect(registrations, hasLength(1));
    final deviceId = (registrations.single.data as Map)['deviceId'] as String;
    expect(deviceId, hasLength(36));
    final tick = container.read(realtimeProvider).syncTick;

    await Future<void>.delayed(const Duration(milliseconds: 100));
    expect(container.read(realtimeProvider).syncTick, greaterThan(tick));
    // The heartbeat is the same call with the same id.
    final beats = backend.requestsTo('POST /realtime/devices');
    expect(beats.length, greaterThan(1));
    expect({for (final r in beats) (r.data as Map)['deviceId']}, {deviceId});

    // In the background nothing polls; coming back syncs at once.
    final realtime = container.read(realtimeProvider.notifier)..pause();
    final paused = container.read(realtimeProvider).syncTick;
    await Future<void>.delayed(const Duration(milliseconds: 60));
    expect(container.read(realtimeProvider).syncTick, paused);
    realtime.resume();
    expect(container.read(realtimeProvider).syncTick, paused + 1);

    // Signing out unregisters the device and stops.
    await container.read(authControllerProvider.notifier).logout();
    await pumpEventQueue();
    expect(
      backend.requests.where(
        (r) => r.method == 'DELETE' && r.path == '/realtime/devices/$deviceId',
      ),
      hasLength(1),
    );
    final count = backend.requestsTo('POST /realtime/devices').length;
    await Future<void>.delayed(const Duration(milliseconds: 80));
    expect(backend.requestsTo('POST /realtime/devices'), hasLength(count));
  });

  test('admins and guests have no chat to register for', () async {
    await start('admin');
    expect(backend.requestsTo('POST /realtime/devices'), isEmpty);
  });
}
