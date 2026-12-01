import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/auth_state.dart';
import 'package:legalmate/state/realtime_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// The device's realtime registration (step 6) and Agora hints (step 6b).
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late ProviderContainer container;
  late List<FakeSignaling> connections;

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
    connections = [];
  });

  tearDown(() => container.dispose());

  Future<void> start(String role) async {
    signedInAs(backend, store, userJson(role: role));
    container = ProviderContainer(
      overrides: [
        ...testOverrides(backend, store),
        signalingFactoryProvider.overrideWithValue((fetchToken, callbacks) {
          final connection = FakeSignaling(fetchToken, callbacks);
          connections.add(connection);
          return connection;
        }),
      ],
    );
    container.read(authControllerProvider);
    await pumpEventQueue();
    container.listen(realtimeProvider, (_, _) {});
    await pumpEventQueue();
  }

  test('registers, heartbeats and polls while signed in', () async {
    await start('lawyer');
    // Agora is off on this backend: polling alone.
    expect(connections, isEmpty);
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

  group('with Agora configured', () {
    setUp(() {
      backend
        ..on(
          'POST /realtime/devices',
          (_) => FakeResponse.ok({
            'realtimeEnabled': true,
            // Long enough that only hints move the tick in these tests.
            'pollIntervalMs': 60000,
            'heartbeatIntervalMs': 60000,
          }),
        )
        ..on(
          'POST /realtime/signaling-token',
          (_) => FakeResponse.ok(signalingTokenJson()),
        )
        ..on(
          'GET /realtime/hint-verification-key',
          (_) => FakeResponse.ok(hintKeyJson()),
        );
    });

    int tick() => container.read(realtimeProvider).syncTick;

    Future<void> deliver(String payload) async {
      connections.single.deliver(payload);
      await pumpEventQueue();
    }

    test('a verified hint syncs at once, anything else is ignored', () async {
      await start('user');
      final connection = connections.single;
      expect(connection.started, isTrue);
      final deviceId =
          (backend.requestsTo('POST /realtime/devices').single.data
              as Map)['deviceId'];
      expect(backend.requestsTo('POST /realtime/signaling-token').single.data, {
        'deviceId': deviceId,
      });

      // Connecting reconciles, since hints may have been missed.
      var before = tick();
      connection.callbacks.onConnected();
      expect(container.read(realtimeProvider).connected, isTrue);
      expect(tick(), before + 1);

      before = tick();
      await deliver(hintFirst);
      expect(tick(), before + 1);
      // A replay, a hint for someone else, another type and junk do nothing.
      await deliver(hintFirst);
      await deliver(hintForSomeoneElse);
      await deliver(hintWrongType);
      await deliver('{"keyId":"x","payload":"y","signature":"z"}');
      expect(tick(), before + 1);
      // The key is cached; the junk's unknown key id cost one more look,
      // and the next one within a minute none.
      await deliver('{"keyId":"y","payload":"y","signature":"z"}');
      expect(
        backend.requestsTo('GET /realtime/hint-verification-key'),
        hasLength(2),
      );

      // In the background a hint waits; coming back syncs anyway.
      final realtime = container.read(realtimeProvider.notifier)..pause();
      before = tick();
      await deliver(hintSecond);
      expect(tick(), before);
      realtime.resume();
      expect(tick(), before + 1);

      connection.callbacks.onDisconnected();
      expect(container.read(realtimeProvider).connected, isFalse);

      // Signing out closes the connection.
      await container.read(authControllerProvider.notifier).logout();
      await pumpEventQueue();
      expect(connection.stopped, isTrue);
    });

    test('chat keeps polling when Agora cannot connect', () async {
      backend.on(
        'POST /realtime/signaling-token',
        (_) => FakeResponse.error(503, 'unavailable'),
      );
      await start('lawyer');
      expect(connections.single.started, isFalse);
      expect(container.read(realtimeProvider).connected, isFalse);
      expect(container.read(realtimeProvider).session.realtimeEnabled, isTrue);
    });
  });
}
