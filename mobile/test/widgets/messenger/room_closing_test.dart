import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/models/call.dart';
import 'package:legalmate/models/conversation.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/call/call_status_text.dart';
import 'package:legalmate/widgets/messenger/room_closing.dart';

// The minutes between a consultation's end and its room closing
// (phase2-data-model.md §4, "Kết thúc").
void main() {
  RoomConsultation consultation({
    required Duration endedAgo,
    Duration grace = const Duration(minutes: 5),
  }) {
    final endAt = DateTime.now().subtract(endedAgo);
    return RoomConsultation(
      slug: 'consult-1',
      serviceName: 'Tư vấn hợp đồng',
      startAt: endAt.subtract(const Duration(hours: 1)),
      endAt: endAt,
      closesAt: endAt.add(grace),
      hasStarted: true,
    );
  }

  Future<void> pump(WidgetTester tester, Widget child) => tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.light(),
      locale: const Locale('en'),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Scaffold(body: child),
    ),
  );

  test('counts down only between the end and the closing', () {
    final now = DateTime.now();
    expect(
      roomClosingLeft(
        consultation(endedAgo: -const Duration(minutes: 10)),
        now,
      ),
      isNull,
    );
    final left = roomClosingLeft(
      consultation(endedAgo: const Duration(minutes: 1)),
      now,
    );
    expect(left!.inMinutes, 4);
    expect(
      roomClosingLeft(consultation(endedAgo: const Duration(minutes: 6)), now),
      isNull,
    );
    expect(roomClosingLeft(null, now), isNull);
  });

  testWidgets('the banner warns while the room is about to close', (
    tester,
  ) async {
    await pump(
      tester,
      RoomClosingBanner(
        consultation: consultation(endedAgo: const Duration(minutes: 1)),
        onClosed: () {},
      ),
    );
    expect(find.byKey(const Key('chat.roomClosing')), findsOneWidget);
    expect(find.textContaining('The room closes in 3:5'), findsOneWidget);

    // Before the end there is nothing to warn about.
    await pump(
      tester,
      RoomClosingBanner(
        consultation: consultation(endedAgo: -const Duration(minutes: 20)),
        onClosed: () {},
      ),
    );
    expect(find.byKey(const Key('chat.roomClosing')), findsNothing);
  });

  testWidgets('asks for the room again once it has closed', (tester) async {
    var asked = 0;
    await pump(
      tester,
      RoomClosingBanner(
        consultation: consultation(
          endedAgo: const Duration(minutes: 5, seconds: 2),
        ),
        onClosed: () => asked += 1,
      ),
    );
    expect(asked, 0, reason: 'not from inside the build');
    await tester.pump(const Duration(milliseconds: 1));
    expect(asked, 1);
    expect(find.byKey(const Key('chat.roomClosing')), findsNothing);
    // Still open on the server (its clock is behind): asked again later.
    await tester.pump(const Duration(seconds: 5));
    await tester.pump(const Duration(milliseconds: 1));
    expect(asked, 2);
  });

  testWidgets('a call past the end counts down to the room closing', (
    tester,
  ) async {
    final room = consultation(endedAgo: const Duration(minutes: 2));
    final now = DateTime.now();
    await pump(
      tester,
      CallStatusText(
        call: ActiveCall(
          callId: 1,
          startedAt: now.subtract(const Duration(minutes: 10)),
          answeredAt: now.subtract(const Duration(minutes: 9)),
          mine: true,
          ringingUntil: now,
        ),
        partyName: 'Nguyễn Văn A',
        joined: true,
        endAt: room.endAt,
        closesAt: room.closesAt,
      ),
    );
    expect(find.byKey(const Key('call.timeLeft')), findsNothing);
    expect(find.byKey(const Key('call.roomClosing')), findsOneWidget);
    expect(
      find.textContaining("Time's up · the call ends in 2:5"),
      findsOneWidget,
    );
  });
}
