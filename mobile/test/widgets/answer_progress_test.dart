import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/assistant/answer_bubble.dart';

// While an answer streams, its progress line sits outside the card:
// alone before the first word, then under the growing card.
void main() {
  Future<void> pump(WidgetTester tester, ChatMessage message) =>
      tester.pumpWidget(
        ProviderScope(
          child: MaterialApp(
            theme: AppTheme.light(),
            locale: const Locale('en'),
            supportedLocales: AppLocalizations.supportedLocales,
            localizationsDelegates: const [
              AppLocalizations.delegate,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            home: Scaffold(body: AnswerBubble(message: message)),
          ),
        ),
      );

  ChatMessage answer(
    String content, {
    bool pending = true,
    bool status = false,
  }) => ChatMessage(
    id: 'a1',
    role: ChatRole.assistant,
    content: content,
    pending: pending,
    placeholder: status,
  );

  Finder card() => find.byKey(const Key('answer.a1'));

  bool isBelow(WidgetTester tester, Finder lower, Finder upper) =>
      tester.getTopLeft(lower).dy >= tester.getBottomLeft(upper).dy;

  testWidgets('thinking shows outside any card', (tester) async {
    await pump(tester, answer(''));
    expect(card(), findsNothing);
    expect(find.byKey(const Key('answer.typing')), findsOneWidget);
    expect(find.text('Thinking...'), findsOneWidget);
  });

  testWidgets("the backend's status shows in the same line", (tester) async {
    await pump(tester, answer('Searching the web...', status: true));
    expect(card(), findsNothing);
    expect(find.text('Searching the web...'), findsOneWidget);
  });

  testWidgets("each new status (the AI's thought headings) replaces the last", (
    tester,
  ) async {
    await pump(
      tester,
      answer('Đang tra cứu văn bản pháp luật...', status: true),
    );
    await pump(tester, answer('Đang xác định khung hình phạt', status: true));
    await tester.pump(const Duration(milliseconds: 300));
    expect(find.text('Đang xác định khung hình phạt'), findsOneWidget);
    expect(find.text('Đang tra cứu văn bản pháp luật...'), findsNothing);
  });

  testWidgets('while writing, "Answering" sits under the card', (tester) async {
    await pump(tester, answer('Theo Điều 123'));
    expect(card(), findsOneWidget);
    final line = find.byKey(const Key('answer.answering'));
    expect(line, findsOneWidget);
    expect(find.text('Answering...'), findsOneWidget);
    expect(isBelow(tester, line, card()), isTrue);
  });

  testWidgets('a finished answer has no progress line', (tester) async {
    await pump(tester, answer('Theo Điều 123', pending: false));
    expect(card(), findsOneWidget);
    expect(find.byKey(const Key('answer.answering')), findsNothing);
    expect(find.byKey(const Key('answer.typing')), findsNothing);
  });
}
