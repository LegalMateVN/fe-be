import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/push.dart';
import 'package:legalmate/services/push_background.dart';
import 'package:legalmate/services/push_notifier.dart';
import 'package:legalmate/state/call_state.dart';
import 'package:legalmate/state/push_state.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../support/app_harness.dart';
import '../support/fakes_messaging.dart';

// Push (step 9) through the app on a fake backend and a fake Firebase: the
// phone registers, a push in front refreshes and shows a banner, a tap
// opens the page the bell would, and signing out unregisters.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late FakePushMessaging messaging;
  late FakePushNotifier notifier;
  const callPath = '/consultations/consult-1/call';

  setUp(() async {
    await resetTestPreferences();
    messaging = FakePushMessaging();
    notifier = FakePushNotifier();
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
      ..on('GET /conversations/current-call', (_) => FakeResponse.ok(null))
      ..on('POST /push/tokens', (_) => const FakeResponse(204))
      ..on('POST /push/tokens/remove', (_) => const FakeResponse(204))
      ..on('PATCH /notifications/41/read', (_) => const FakeResponse(204))
      ..on('POST /notifications/41/read', (_) => const FakeResponse(204))
      ..on('POST /auth/logout', (_) => FakeResponse.ok(null))
      ..on('POST $callPath/end', (_) => const FakeResponse(201));
    stubCatalog(backend);
    stubRoom(backend);
    store = MemorySessionStore();
  });

  Future<void> start(WidgetTester tester, {String role = 'user'}) async {
    signedInAs(backend, store, userJson(role: role));
    await pumpTestApp(
      tester,
      backend,
      store,
      height: 1200,
      overrides: [
        pushMessagingProvider.overrideWithValue(messaging),
        pushNotifierProvider.overrideWithValue(notifier),
        callRingtoneProvider.overrideWithValue(FakeRingtone()),
      ],
    );
  }

  testWidgets('registers this phone with its language, and again on refresh', (
    tester,
  ) async {
    await start(tester, role: 'lawyer');
    final registrations = backend.requestsTo('POST /push/tokens');
    expect(registrations, hasLength(1));
    expect(registrations.single.data, {
      'token': 'fcm-token-1',
      'platform': 'android',
      'language': 'en',
    });
    // What the background isolate words notifications with.
    final prefs = await SharedPreferences.getInstance();
    expect(prefs.getString(pushLanguageKey), 'en');
    expect(prefs.getString(pushRoleKey), 'lawyer');

    messaging
      ..currentToken = 'fcm-token-2'
      ..refreshes.add('fcm-token-2');
    await tester.pumpAndSettle();
    expect(
      (backend.requestsTo('POST /push/tokens').last.data as Map)['token'],
      'fcm-token-2',
    );
  });

  testWidgets('a push in front shows a banner, a call push does not', (
    tester,
  ) async {
    await start(tester);
    messaging.foreground.add(notificationPushJson(type: 'topup_succeeded'));
    await tester.pumpAndSettle();
    expect(notifier.presented.single, isA<NotificationPush>());

    messaging.foreground.add(callPushJson());
    await tester.pumpAndSettle();
    // The in-app ringer carries a call while the app is open.
    expect(notifier.presented, hasLength(1));

    // An ended call takes a ringing notification down.
    messaging.foreground.add(callPushJson(event: 'ended'));
    await tester.pumpAndSettle();
    expect(notifier.presented.last, isA<CallEndedPush>());
  });

  testWidgets('tapping a message notification opens the room', (tester) async {
    await start(tester);
    notifier.tap(PushPayload.parse(notificationPushJson())!);
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('chat.partyName')), findsOneWidget);
    expect(
      backend.requests.where((r) => r.path == '/notifications/41/read'),
      isNotEmpty,
    );
  });

  testWidgets('answering from the call notification opens the call', (
    tester,
  ) async {
    backend.on(
      'GET /conversations/$conversationSlug',
      (_) => FakeResponse.ok(roomJson(canCall: true)),
    );
    backend.on(callPath, (_) => FakeResponse.ok(callCredentialJson()));
    await start(tester);
    notifier.tap(PushPayload.parse(callPushJson())!, pushActionAnswer);
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.byKey(const Key('call.screen')), findsOneWidget);
  });

  testWidgets('declining from the call notification ends the call', (
    tester,
  ) async {
    await start(tester);
    notifier.tap(PushPayload.parse(callPushJson())!, pushActionDecline);
    await tester.pumpAndSettle();
    expect(backend.requestsTo('POST $callPath/end'), hasLength(1));
  });

  testWidgets('the tap that launched the app is acted on', (tester) async {
    notifier.launch = (data: notificationPushJson(), action: null);
    await start(tester);
    expect(find.byKey(const Key('chat.partyName')), findsOneWidget);
  });

  testWidgets('signing out unregisters this phone first', (tester) async {
    await start(tester);
    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    // To the end of the page, clear of the floating tab bar.
    await tester.drag(find.byType(ListView).first, const Offset(0, -800));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.logout')));
    await tester.pumpAndSettle();
    final confirm = find.byKey(const Key('dialog.confirm'));
    if (confirm.evaluate().isNotEmpty) {
      await tester.tap(confirm);
      await tester.pumpAndSettle();
    }
    final removed = backend.requestsTo('POST /push/tokens/remove');
    expect(removed, hasLength(1));
    expect((removed.single.data as Map)['token'], 'fcm-token-1');
    expect(messaging.deleted, isTrue);
    // Before the session ended, so the request was still signed in.
    final logout = backend.requests.indexWhere((r) => r.path == '/auth/logout');
    final remove = backend.requests.indexWhere(
      (r) => r.path == '/push/tokens/remove',
    );
    expect(remove, lessThan(logout));
  });

  test('a push is read back from its data, and anything else is ignored', () {
    final message = PushPayload.parse(notificationPushJson())!;
    expect(
      (message as NotificationPush).notification.data['conversationSlug'],
      conversationSlug,
    );
    final call = PushPayload.parse(callPushJson())! as CallRingingPush;
    expect(call.consultationSlug, 'consult-1');
    expect(PushPayload.parse(call.toData()), isA<CallRingingPush>());
    expect(PushPayload.parse({'kind': 'other'}), isNull);
    expect(PushPayload.parse({'kind': 'call', 'callId': 'x'}), isNull);
  });
}
