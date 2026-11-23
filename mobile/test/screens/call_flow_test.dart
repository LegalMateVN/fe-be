import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/call_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// Calls (step 7) through the app on a fake backend and a fake Agora: the
// room's call buttons and bar, the call screen, and the ringer.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late List<FakeCallMedia> medias;
  late FakeRingtone ringtone;
  const roomPath = '/conversations/$conversationSlug';
  const callPath = '/consultations/consult-1/call';
  Map<String, dynamic> room = roomJson(canCall: true);

  setUp(() async {
    await resetTestPreferences();
    medias = [];
    ringtone = FakeRingtone();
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

  testWidgets('a video call shows ourselves in the corner', (tester) async {
    await start(tester);
    await openRoom(tester);
    await tester.tap(find.byKey(const Key('call.startVideo')));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(medias.single.cameraOn, isTrue);
    expect(find.byKey(const Key('call.selfView')), findsOneWidget);
    expect(find.byKey(const Key('call.flip')), findsOneWidget);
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
