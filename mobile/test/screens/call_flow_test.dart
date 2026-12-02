import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/services/call_media.dart';
import 'package:legalmate/state/call_state.dart';
import 'package:legalmate/state/push_state.dart';
import 'package:legalmate/widgets/call/call_controls.dart';
import 'package:legalmate/widgets/call/call_top_bar.dart';
import 'package:legalmate/widgets/call/call_video_stage.dart';
import 'package:legalmate/widgets/call/call_view.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// Calls (step 7) through the app on a fake backend and a fake Agora: the
// room's call buttons and bar, the call screen, and the ringer.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late List<FakeCallMedia> medias;
  late FakeRingtone ringtone;
  late FakeCallDevice device;
  late FakePushNotifier notifier;
  const roomPath = '/conversations/$conversationSlug';
  const callPath = '/consultations/consult-1/call';
  Map<String, dynamic> room = roomJson(canCall: true);

  setUp(() async {
    await resetTestPreferences();
    medias = [];
    ringtone = FakeRingtone();
    device = FakeCallDevice();
    notifier = FakePushNotifier();
    room = roomJson(canCall: true);
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on(
        'GET /conversations/threads',
        (_) => FakeResponse.ok({
          'threads': [threadJson()],
          'nextCursor': null,
        }),
      )
      ..on('GET /conversations/current-call', (_) => FakeResponse.ok(null));
    stubCatalog(backend);
    stubRoom(backend);
    backend
      ..on('GET $roomPath', (_) => FakeResponse.ok(room))
      ..on('POST $callPath', (_) {
        room = roomJson(canCall: true, activeCall: activeCallJson(mine: true));
        return FakeResponse.ok(callCredentialJson());
      })
      ..on('POST $callPath/end', (_) {
        room = roomJson(canCall: true);
        return const FakeResponse(201);
      });
    store = MemorySessionStore();
  });

  Future<void> start(WidgetTester tester) async {
    signedInAs(backend, store, userJson());
    await pumpTestApp(
      tester,
      backend,
      store,
      height: 1200,
      overrides: [
        callRingtoneProvider.overrideWithValue(ringtone),
        callDeviceProvider.overrideWithValue(device),
        pushNotifierProvider.overrideWithValue(notifier),
        callMediaFactoryProvider.overrideWithValue((callbacks) {
          final media = FakeCallMedia(callbacks);
          medias.add(media);
          return media;
        }),
      ],
    );
  }

  Future<void> openRoom(WidgetTester tester) async {
    await tester.tap(find.byKey(const Key('home.messages')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('inbox.thread.$conversationSlug')));
    await tester.pumpAndSettle();
  }

  testWidgets('calls from the room and hangs up', (tester) async {
    await start(tester);
    await openRoom(tester);
    expect(find.byKey(const Key('call.startVideo')), findsOneWidget);

    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    // Long enough for the call screen to finish sliding over the room.
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.byKey(const Key('call.screen')), findsOneWidget);
    expect(backend.requestsTo('POST $callPath'), hasLength(1));
    expect(medias.single.credential, isNotNull);
    expect(find.text('Luật sư Trần B'), findsOneWidget);
    expect(find.text('Tư vấn hợp đồng'), findsOneWidget);

    await tester.tap(find.byKey(const Key('call.mute')));
    await tester.pump();
    expect(medias.single.muted, isTrue);
    expect(find.text('Unmute'), findsOneWidget);

    await tester.tap(find.byKey(const Key('call.hangUp')));
    await tester.pumpAndSettle();
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
    expect(medias.single.stopped, isTrue);
    // Back in the room, which offers to call again.
    expect(find.byKey(const Key('call.screen')), findsNothing);
    expect(find.byKey(const Key('call.start')), findsOneWidget);
  });

  group('a video call', () {
    const screen = Size(411, 1200);
    Rect tile(WidgetTester tester, CallFeed feed) =>
        tester.getRect(find.byKey(Key('call.tile.${feed.name}')));

    Future<FakeCallMedia> call(WidgetTester tester) async {
      await start(tester);
      await openRoom(tester);
      await tester.tap(find.byKey(const Key('call.startVideo')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 600));
      return medias.single;
    }

    // The other side picks up with their camera on.
    Future<void> joins(WidgetTester tester, FakeCallMedia media) async {
      media.callbacks.onRemotePresent(true);
      media.callbacks.onRemoteVideo(true);
      await tester.pumpAndSettle();
    }

    Future<void> hangUp(WidgetTester tester) async {
      await tester.tap(find.byKey(const Key('call.hangUp')));
      await tester.pumpAndSettle();
    }

    testWidgets('fills the screen with us, then puts us in the corner', (
      tester,
    ) async {
      final media = await call(tester);
      expect(media.cameraOn, isTrue);
      expect(find.byKey(const Key('call.stage')), findsOneWidget);
      expect(tile(tester, CallFeed.local), Offset.zero & screen);
      // The camera switch is at the top, as phone video calls have it.
      await tester.tap(find.byKey(const Key('call.flip')));
      expect(media.switches, 1);

      await joins(tester, media);
      expect(tile(tester, CallFeed.remote), Offset.zero & screen);
      final small = tile(tester, CallFeed.local);
      expect(small.width, lessThan(200));
      // Top right, below the top bar.
      expect(small.right, screen.width - 16);
      expect(small.top, CallTopBar.height);
      expect(find.text('Luật sư Trần B joined the call'), findsOneWidget);
      await hangUp(tester);
    });

    testWidgets(
      'a tap on the small window swaps, a drag moves it to a corner',
      (tester) async {
        final media = await call(tester);
        await joins(tester, media);
        await tester.tap(find.byKey(const Key('call.tile.local')));
        await tester.pumpAndSettle();
        expect(tile(tester, CallFeed.local), Offset.zero & screen);
        expect(tile(tester, CallFeed.remote).width, lessThan(200));

        await tester.drag(
          find.byKey(const Key('call.tile.remote')),
          const Offset(-300, 700),
        );
        await tester.pumpAndSettle();
        final moved = tile(tester, CallFeed.remote);
        // Bottom left, above the controls.
        expect(moved.left, 16);
        expect(moved.bottom, screen.height - CallControls.height);
        await hangUp(tester);
      },
    );

    testWidgets('a swipe down shows both the same size, a swipe up goes back', (
      tester,
    ) async {
      final media = await call(tester);
      await joins(tester, media);
      final big = find.byKey(const Key('call.tile.remote'));
      await tester.fling(big, const Offset(0, 300), 1500);
      await tester.pumpAndSettle();
      // Ourselves on top.
      expect(tile(tester, CallFeed.local), const Rect.fromLTWH(0, 0, 411, 600));
      expect(
        tile(tester, CallFeed.remote),
        const Rect.fromLTWH(0, 600, 411, 600),
      );

      await tester.fling(big, const Offset(0, -300), 1500);
      await tester.pumpAndSettle();
      expect(tile(tester, CallFeed.remote), Offset.zero & screen);
      expect(tile(tester, CallFeed.local).width, lessThan(200));
      await hangUp(tester);
    });

    testWidgets('a wide picture is shown whole, a double tap fills', (
      tester,
    ) async {
      final media = await call(tester);
      await joins(tester, media);
      // A web camera: wider than the upright phone.
      media.callbacks.onVideoShape(local: false, aspect: 16 / 9);
      await tester.pumpAndSettle();
      final video = find.byKey(const Key('fake.remoteView'));
      void expectSize(Size expected) {
        final size = tester.getSize(video);
        expect(size.width, closeTo(expected.width, 0.01));
        expect(size.height, closeTo(expected.height, 0.01));
      }

      expectSize(const Size(411, 411 * 9 / 16));
      // Around it, the same picture blurred rather than black bands.
      expect(find.byKey(const Key('fake.remoteBackdrop')), findsOneWidget);
      expect(find.byKey(const Key('call.tileBlur')), findsOneWidget);

      final big = find.byKey(const Key('call.tile.remote'));
      await tester.tap(big);
      await tester.pump(const Duration(milliseconds: 60));
      await tester.tap(big);
      await tester.pumpAndSettle();
      expectSize(const Size(1200 * 16 / 9, 1200));
      expect(find.byKey(const Key('call.tileBlur')), findsNothing);

      // Ourselves: the small window takes the picture's shape.
      media.callbacks.onVideoShape(local: true, aspect: 3 / 4);
      await tester.pumpAndSettle();
      final small = tile(tester, CallFeed.local);
      expect(small.width / small.height, closeTo(3 / 4, 0.01));
      await hangUp(tester);
    });

    testWidgets(
      'a camera that is off shows the photo; both off is a voice call',
      (tester) async {
        final media = await call(tester);
        media.callbacks.onRemotePresent(true);
        await tester.pumpAndSettle();
        // Their camera is off, ours is on.
        expect(find.byKey(const Key('call.stage')), findsOneWidget);
        expect(find.byKey(const Key('call.tileCameraOff')), findsOneWidget);

        await tester.tap(find.byKey(const Key('call.camera')));
        await tester.pumpAndSettle();
        expect(find.byKey(const Key('call.stage')), findsNothing);
        expect(find.text('Tư vấn hợp đồng'), findsOneWidget);
        // Back at the ear.
        expect(media.speakerOn, isFalse);
        await hangUp(tester);
      },
    );

    testWidgets('the sound button picks the output', (tester) async {
      final media = await call(tester);
      expect(find.text('Speaker'), findsOneWidget);
      await tester.tap(find.byKey(const Key('call.speaker')));
      await tester.pump();
      expect(device.outputsShown, 1);
      expect(media.speakerOn, isTrue);

      media.callbacks.onAudioRoute(CallAudioRoute.bluetooth);
      await tester.pump();
      expect(find.text('Bluetooth'), findsOneWidget);
      await hangUp(tester);
    });

    testWidgets('without a list of outputs or a headset it says so', (
      tester,
    ) async {
      device.hasOutputPicker = false;
      await call(tester);
      await tester.tap(find.byKey(const Key('call.speaker')));
      await tester.pump();
      expect(find.textContaining('No headset or Bluetooth'), findsOneWidget);
      await tester.pump(CallView.noticeDuration);
      expect(find.textContaining('No headset or Bluetooth'), findsNothing);
      await hangUp(tester);
    });

    testWidgets('shows a muted microphone, a weak link and a departure', (
      tester,
    ) async {
      final media = await call(tester);
      await joins(tester, media);
      media.callbacks.onRemoteMuted(true);
      media.callbacks.onLink(CallLink.weak);
      await tester.pump();
      expect(find.byKey(const Key('call.remoteMuted')), findsOneWidget);
      expect(find.text('Weak connection'), findsOneWidget);

      media.callbacks.onLink(CallLink.reconnecting);
      await tester.pump();
      expect(find.text('Reconnecting…'), findsOneWidget);

      media.callbacks.onRemotePresent(false);
      await tester.pump();
      expect(find.text('Luật sư Trần B left the call'), findsOneWidget);
      await hangUp(tester);
    });

    testWidgets('with the controls gone the small window goes to the corner', (
      tester,
    ) async {
      final media = await call(tester);
      await joins(tester, media);
      expect(tile(tester, CallFeed.local).top, CallTopBar.height);
      await tester.pump(CallView.chromeHideDelay);
      await tester.pumpAndSettle();
      expect(tile(tester, CallFeed.local).top, 12);

      // Back with the controls, it moves clear of them.
      await tester.tap(find.byKey(const Key('call.tile.remote')));
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pumpAndSettle();
      expect(tile(tester, CallFeed.local).top, CallTopBar.height);
      await hangUp(tester);
    });

    testWidgets('shrunk, the window shows them and us in its corner', (
      tester,
    ) async {
      final media = await call(tester);
      await joins(tester, media);
      await tester.tap(find.byKey(const Key('call.minimize')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('call.mini')), findsOneWidget);
      expect(
        find.descendant(
          of: find.byKey(const Key('call.mini')),
          matching: find.byKey(const Key('fake.remoteView')),
        ),
        findsOneWidget,
      );
      expect(find.byKey(const Key('call.miniSelf')), findsOneWidget);

      await tester.tap(find.byKey(const Key('call.miniOpen')));
      await tester.pumpAndSettle();
      await hangUp(tester);
    });

    testWidgets('the controls fade and come back with a tap', (tester) async {
      final media = await call(tester);
      await joins(tester, media);
      double opacity() => tester
          .widget<AnimatedOpacity>(
            find.ancestor(
              of: find.byKey(const Key('call.hangUp')),
              matching: find.byType(AnimatedOpacity),
            ),
          )
          .opacity;
      expect(opacity(), 1);
      await tester.pump(CallView.chromeHideDelay);
      await tester.pumpAndSettle();
      expect(opacity(), 0);

      await tester.tap(find.byKey(const Key('call.tile.remote')));
      // Past the wait for a second tap.
      await tester.pump(const Duration(milliseconds: 400));
      await tester.pumpAndSettle();
      expect(opacity(), 1);
      await hangUp(tester);
    });
  });

  testWidgets('shrinks to a window over the app and opens again', (
    tester,
  ) async {
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));

    await tester.tap(find.byKey(const Key('call.minimize')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('call.screen')), findsNothing);
    expect(find.byKey(const Key('call.mini')), findsOneWidget);
    // A voice call: no picture of ourselves in it.
    expect(find.byKey(const Key('call.miniSelf')), findsNothing);
    // The call goes on behind the room.
    expect(medias.single.stopped, isFalse);
    expect(backend.requestsTo('POST $callPath/end'), isEmpty);
    expect(device.screenKeptOn, isFalse);

    await tester.tap(find.byKey(const Key('call.miniOpen')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('call.hangUp')), findsOneWidget);
    expect(find.byKey(const Key('call.mini')), findsNothing);
    // The same call: not joined a second time.
    expect(medias, hasLength(1));
    expect(backend.requestsTo('POST $callPath'), hasLength(1));

    await tester.tap(find.byKey(const Key('call.hangUp')));
    await tester.pumpAndSettle();
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
  });

  testWidgets('a shrunk call that ends takes its window with it', (
    tester,
  ) async {
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    // A swipe down on the voice screen shrinks it too.
    await tester.fling(
      find.byKey(const Key('call.voice')),
      const Offset(0, 300),
      1500,
    );
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('call.mini')), findsOneWidget);

    // The other side hangs up.
    room = roomJson(canCall: true);
    medias.single.callbacks.onRemotePresent(false);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('call.mini')), findsNothing);
    expect(medias.single.stopped, isTrue);
    expect(find.text('The call has ended.'), findsOneWidget);
  });

  testWidgets('left on the home screen, the call alone fills the floating '
      'window, shrunk or not', (tester) async {
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    expect(find.byKey(const Key('call.pip')), findsNothing);

    // Android shrinks the app into the system's window.
    medias.single.callbacks.onPictureInPicture!(true);
    await tester.pump();
    expect(find.byKey(const Key('call.pip')), findsOneWidget);
    // It covers the whole app: the call screen's buttons are not in it.
    expect(
      tester.getSize(find.byKey(const Key('call.pip'))),
      tester.getSize(find.byType(MaterialApp)),
    );
    medias.single.callbacks.onPictureInPicture!(false);
    await tester.pump();
    expect(find.byKey(const Key('call.pip')), findsNothing);
    expect(find.byKey(const Key('call.hangUp')), findsOneWidget);

    // Shrunk in the app first: the window shows the call, not the room.
    await tester.tap(find.byKey(const Key('call.minimize')));
    await tester.pumpAndSettle();
    medias.single.callbacks.onPictureInPicture!(true);
    await tester.pump();
    expect(find.byKey(const Key('call.pip')), findsOneWidget);

    // The other side hangs up meanwhile: the call and its window go.
    room = roomJson(canCall: true);
    medias.single.callbacks.onRemotePresent(false);
    await tester.pumpAndSettle();
    expect(medias.single.stopped, isTrue);
    expect(find.byKey(const Key('call.pip')), findsNothing);
  });

  testWidgets('the chat opens over the call and its bar goes back in', (
    tester,
  ) async {
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    expect(device.landscape, isTrue);

    await tester.tap(find.byKey(const Key('call.chat')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('call.bar')), findsOneWidget);
    // The room stays upright; the call goes on.
    expect(device.landscape, isFalse);
    expect(medias.single.stopped, isFalse);

    await tester.tap(find.byKey(const Key('call.barOpen')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('call.hangUp')), findsOneWidget);
    expect(device.landscape, isTrue);
    expect(backend.requestsTo('POST $callPath'), hasLength(1));
    expect(backend.requestsTo('POST $callPath/end'), isEmpty);

    await tester.tap(find.byKey(const Key('call.hangUp')));
    await tester.pumpAndSettle();
  });

  testWidgets('keeps the screen on, and dark at the ear on a voice call', (
    tester,
  ) async {
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    expect(device.screenKeptOn, isTrue);
    expect(device.atEar, isTrue);

    await tester.tap(find.byKey(const Key('call.speaker')));
    await tester.pump();
    expect(device.atEar, isFalse);

    await tester.tap(find.byKey(const Key('call.hangUp')));
    await tester.pumpAndSettle();
    expect(device.screenKeptOn, isFalse);
    expect(device.landscape, isFalse);
  });

  testWidgets('shows what is left of the consultation once answered', (
    tester,
  ) async {
    final endAt = DateTime.now().add(const Duration(minutes: 25));
    backend.on('POST $callPath', (_) {
      room = roomJson(
        canCall: true,
        endAt: endAt,
        activeCall: activeCallJson(mine: true, answered: true),
      );
      return FakeResponse.ok(callCredentialJson());
    });
    room = roomJson(canCall: true, endAt: endAt);
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 600));
    // The room learns of the answered call on the next sync.
    medias.single.callbacks.onRemotePresent(true);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 100));
    expect(find.byKey(const Key('call.timeLeft')), findsOneWidget);
    expect(find.textContaining('left in the consultation'), findsOneWidget);

    await tester.tap(find.byKey(const Key('call.hangUp')));
    await tester.pumpAndSettle();
  });

  testWidgets('an incoming call rings over any screen and is answered', (
    tester,
  ) async {
    backend.on(
      'GET /conversations/current-call',
      (_) => FakeResponse.ok(currentCallJson()),
    );
    room = roomJson(canCall: true, activeCall: activeCallJson());
    backend.on('POST $callPath', (_) {
      room = roomJson(
        canCall: true,
        activeCall: activeCallJson(answered: true),
      );
      backend.on(
        'GET /conversations/current-call',
        (_) => FakeResponse.ok(null),
      );
      return FakeResponse.ok(callCredentialJson(mine: false));
    });
    await start(tester);
    expect(find.byKey(const Key('call.ringer')), findsOneWidget);
    expect(find.text('Luật sư Trần B is calling you'), findsOneWidget);
    expect(find.text('Tư vấn qua điện thoại'), findsOneWidget);
    expect(ringtone.playing, isTrue);
    // The phone's own notification for the call goes: the card rings now,
    // and it would stay after the call is picked up.
    expect(notifier.cancelledCalls, [7]);

    await tester.tap(find.byKey(const Key('call.ringerAnswer')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byKey(const Key('call.screen')), findsOneWidget);
    expect(find.byKey(const Key('call.ringer')), findsNothing);
    expect(ringtone.playing, isFalse);
    expect(backend.requestsTo('POST $callPath'), hasLength(1));
    expect(find.textContaining('In a call'), findsOneWidget);

    await tester.tap(find.byKey(const Key('call.hangUp')));
    await tester.pumpAndSettle();
  });

  testWidgets('declining from the ringer ends the call', (tester) async {
    backend.on(
      'GET /conversations/current-call',
      (_) => FakeResponse.ok(currentCallJson()),
    );
    backend.on('POST $callPath/end', (_) {
      backend.on(
        'GET /conversations/current-call',
        (_) => FakeResponse.ok(null),
      );
      return const FakeResponse(201);
    });
    await start(tester);
    await tester.tap(find.byKey(const Key('call.ringerDecline')));
    await tester.pumpAndSettle();
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
    expect(find.byKey(const Key('call.ringer')), findsNothing);
    expect(ringtone.playing, isFalse);
  });

  group('a locked phone', () {
    testWidgets('shows the app over its lock screen only while a call rings '
        'or goes on', (tester) async {
      backend.on(
        'GET /conversations/current-call',
        (_) => FakeResponse.ok(currentCallJson()),
      );
      room = roomJson(canCall: true, activeCall: activeCallJson());
      backend.on('POST $callPath', (_) {
        room = roomJson(
          canCall: true,
          activeCall: activeCallJson(answered: true),
        );
        backend.on(
          'GET /conversations/current-call',
          (_) => FakeResponse.ok(null),
        );
        return FakeResponse.ok(callCredentialJson(mine: false));
      });
      await start(tester);
      await tester.pump();
      expect(find.byKey(const Key('call.ringer')), findsOneWidget);
      expect(device.overLockScreen, [true]);

      // Answered: the call screen keeps it.
      await tester.tap(find.byKey(const Key('call.ringerAnswer')));
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 300));
      expect(find.byKey(const Key('call.screen')), findsOneWidget);
      expect(device.overLockScreen, [true]);

      // Hung up: the lock screen covers the app again.
      await tester.tap(find.byKey(const Key('call.hangUp')));
      await tester.pumpAndSettle();
      expect(device.overLockScreen, [true, false]);
    });

    testWidgets('a declined call gives the lock screen back', (tester) async {
      backend.on(
        'GET /conversations/current-call',
        (_) => FakeResponse.ok(currentCallJson()),
      );
      backend.on('POST $callPath/end', (_) {
        backend.on(
          'GET /conversations/current-call',
          (_) => FakeResponse.ok(null),
        );
        return const FakeResponse(201);
      });
      await start(tester);
      await tester.pump();
      expect(device.overLockScreen, [true]);
      await tester.tap(find.byKey(const Key('call.ringerDecline')));
      await tester.pumpAndSettle();
      expect(device.overLockScreen, [true, false]);
    });

    testWidgets('no call when the app opens: the lock screen stays', (
      tester,
    ) async {
      await start(tester);
      await tester.pump();
      expect(device.overLockScreen, [false]);
    });
  });

  testWidgets('the room shows a ringing call with answer and decline', (
    tester,
  ) async {
    room = roomJson(canCall: true, activeCall: activeCallJson());
    await start(tester);
    await openRoom(tester);
    expect(find.byKey(const Key('call.bar')), findsOneWidget);
    expect(find.byKey(const Key('call.start')), findsNothing);
    expect(find.text('Answer'), findsOneWidget);
    await tester.tap(find.byKey(const Key('call.barHangUp')));
    await tester.pumpAndSettle();
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
  });

  testWidgets('keeps the buttons when calling is off and says why on a tap', (
    tester,
  ) async {
    room = roomJson(callBlockedReason: 'calls_unavailable');
    await start(tester);
    await openRoom(tester);
    expect(find.byKey(const Key('call.start')), findsOneWidget);
    await tester.tap(find.byKey(const Key('call.start')));
    await tester.pump();
    expect(find.text('Calling is not enabled'), findsOneWidget);
    // Nothing was placed.
    expect(backend.requestsTo('POST $callPath'), isEmpty);
  });

  testWidgets('says a chat-only consultation has no calls', (tester) async {
    room = roomJson(callBlockedReason: 'not_a_call_service');
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.startVideo')));
    await tester.pump();
    expect(
      find.text('This consultation was booked as chat only, without calls.'),
      findsOneWidget,
    );
  });
}
