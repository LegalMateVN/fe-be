import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/services/call_media.dart';
import 'package:legalmate/state/auth_state.dart';
import 'package:legalmate/state/call_state.dart';
import 'package:legalmate/state/realtime_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// Calls (step 7): the call screen's controller and the ringer, on a fake
// backend and a fake Agora.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late ProviderContainer container;
  late List<FakeCallMedia> medias;
  CallFailure? failStart;
  var refuseCamera = false;
  const roomPath = '/conversations/$conversationSlug';
  const callPath = '/consultations/consult-1/call';
  Map<String, dynamic>? activeCall;

  setUp(() async {
    await resetTestPreferences();
    medias = [];
    failStart = null;
    refuseCamera = false;
    activeCall = null;
    backend = FakeBackend()
      ..on(
        'POST /realtime/devices',
        (_) => FakeResponse.ok({
          'realtimeEnabled': false,
          'pollIntervalMs': 60000,
          'heartbeatIntervalMs': 60000,
        }),
      )
      ..on(
        'GET $roomPath',
        (_) => FakeResponse.ok(roomJson(canCall: true, activeCall: activeCall)),
      )
      ..on('POST $callPath', (_) {
        activeCall = activeCallJson(mine: true);
        return FakeResponse.ok(callCredentialJson());
      })
      ..on('POST $callPath/end', (_) {
        activeCall = null;
        return const FakeResponse(201);
      })
      ..on('GET /conversations/current-call', (_) => FakeResponse.ok(null));
    store = MemorySessionStore();
    signedInAs(backend, store, userJson());
    container = ProviderContainer(
      overrides: [
        ...testOverrides(backend, store),
        callMediaFactoryProvider.overrideWithValue((callbacks) {
          final media = FakeCallMedia(
            callbacks,
            failStart: failStart,
            refuseCamera: refuseCamera,
          );
          medias.add(media);
          return media;
        }),
      ],
    );
    container.read(authControllerProvider);
    await pumpEventQueue();
  });

  tearDown(() => container.dispose());

  CallArgs args({bool video = false}) =>
      (conversationSlug: conversationSlug, withVideo: video);

  Future<ProviderSubscription<CallState>> open({bool video = false}) async {
    final subscription = container.listen(
      callProvider(args(video: video)),
      (_, _) {},
    );
    await pumpEventQueue();
    return subscription;
  }

  test('opening the screen calls and joins with the microphone', () async {
    await open();
    expect(backend.requestsTo('POST $callPath'), hasLength(1));
    final media = medias.single;
    expect(media.credential!.roomId, 'consultation-call-7');
    expect(media.credential!.uid, 1);
    final state = container.read(callProvider(args()));
    expect(state.joined, isTrue);
    expect(state.cameraOn, isFalse);
    // A voice call is held at the ear.
    expect(media.speakerOn, isFalse);

    // Syncing again never joins a second time.
    container.read(realtimeProvider.notifier).requestSync();
    await pumpEventQueue();
    expect(backend.requestsTo('POST $callPath'), hasLength(1));

    final controller = container.read(callProvider(args()).notifier);
    await controller.toggleMute();
    expect(media.muted, isTrue);
    await controller.toggleSpeaker();
    expect(media.speakerOn, isTrue);
  });

  test('a video call turns the camera and the speaker on', () async {
    await open(video: true);
    final media = medias.single;
    expect(media.cameraOn, isTrue);
    expect(media.speakerOn, isTrue);
    expect(container.read(callProvider(args(video: true))).cameraOn, isTrue);
  });

  test('a refused camera keeps the call going on sound', () async {
    refuseCamera = true;
    await open(video: true);
    final state = container.read(callProvider(args(video: true)));
    expect(state.joined, isTrue);
    expect(state.cameraOn, isFalse);
    expect(state.problem, CallProblem.camera);
    expect(backend.requestsTo('POST $callPath/end'), isEmpty);
  });

  test('a refused microphone takes the call down again', () async {
    failStart = CallFailure.microphone;
    await open();
    final state = container.read(callProvider(args()));
    expect(state.joined, isFalse);
    expect(state.problem, CallProblem.microphone);
    // The other side must not be left ringing.
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
  });

  test('hanging up ends the call on the server and stops the media', () async {
    await open();
    final ended = await container.read(callProvider(args()).notifier).hangUp();
    expect(ended, isTrue);
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
    expect(medias.single.stopped, isTrue);
    expect(container.read(callProvider(args())).over, isTrue);
  });

  test('the other side hanging up ends it here', () async {
    await open();
    activeCall = null;
    container.read(realtimeProvider.notifier).requestSync();
    await pumpEventQueue();
    final state = container.read(callProvider(args()));
    expect(state.over, isTrue);
    expect(medias.single.stopped, isTrue);
    // Nothing left to end on the server.
    expect(backend.requestsTo('POST $callPath/end'), isEmpty);
  });

  test('leaving the screen hangs up', () async {
    final subscription = await open();
    subscription.close();
    await pumpEventQueue();
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
    expect(medias.single.stopped, isTrue);
  });

  test('our own ringing gives up when its time is up', () async {
    backend.on('POST $callPath', (_) {
      activeCall = activeCallJson(
        mine: true,
        ringingFor: const Duration(milliseconds: 50),
      );
      return FakeResponse.ok(callCredentialJson());
    });
    await open();
    // The room only reports the call on the next sync.
    container.read(realtimeProvider.notifier).requestSync();
    await pumpEventQueue();
    await Future<void>.delayed(const Duration(milliseconds: 120));
    await pumpEventQueue();
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
    expect(container.read(callProvider(args())).over, isTrue);
  });

  test('a room that cannot call never joins', () async {
    backend.on(
      'GET $roomPath',
      (_) => FakeResponse.ok(roomJson(callBlockedReason: 'calls_unavailable')),
    );
    await open();
    expect(backend.requestsTo('POST $callPath'), isEmpty);
    expect(medias, isEmpty);
  });

  group('the ringer', () {
    test('shows a call from the other side until it is dismissed', () async {
      backend.on(
        'GET /conversations/current-call',
        (_) => FakeResponse.ok(currentCallJson()),
      );
      container.listen(incomingCallProvider, (_, _) {});
      await pumpEventQueue();
      final ringer = container.read(incomingCallProvider);
      expect(ringer.visible!.consultationSlug, 'consult-1');

      container.read(incomingCallProvider.notifier).dismiss();
      expect(container.read(incomingCallProvider).visible, isNull);
      // Still dismissed after the next poll of the same call.
      container.read(realtimeProvider.notifier).requestSync();
      await pumpEventQueue();
      expect(container.read(incomingCallProvider).visible, isNull);
    });

    test('ignores our own call and one already picked up', () async {
      var call = {...currentCallJson(), 'call': activeCallJson(mine: true)};
      backend.on(
        'GET /conversations/current-call',
        (_) => FakeResponse.ok(call),
      );
      container.listen(incomingCallProvider, (_, _) {});
      await pumpEventQueue();
      expect(container.read(incomingCallProvider).visible, isNull);

      call = {...currentCallJson(), 'call': activeCallJson(answered: true)};
      container.read(realtimeProvider.notifier).requestSync();
      await pumpEventQueue();
      expect(container.read(incomingCallProvider).visible, isNull);
    });

    test('declining ends the call', () async {
      backend.on(
        'GET /conversations/current-call',
        (_) => FakeResponse.ok(currentCallJson()),
      );
      container.listen(incomingCallProvider, (_, _) {});
      await pumpEventQueue();
      await container.read(incomingCallProvider.notifier).decline();
      expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
      expect(container.read(incomingCallProvider).visible, isNull);
    });
  });
}
