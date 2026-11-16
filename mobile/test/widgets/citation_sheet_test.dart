import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/assistant/citation_sheet.dart';

// A source found by web search (the legal document store had nothing) is
// labelled as a web source and opens the original page, not a document.
void main() {
  Future<void> pump(WidgetTester tester, Citation citation) =>
      tester.pumpWidget(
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
          home: Scaffold(body: CitationSheet(citation: citation)),
        ),
      );

  testWidgets('a web source shows its site and opens the page', (tester) async {
    final citation = Citation.fromJson({
      'index': 1,
      'content': 'Nhà yến cách khu dân cư dưới 300 m...',
      'document_title': 'Nuôi chim yến trong khu dân cư',
      'source_type': 'web',
      'url': 'https://vbpl.vn/a',
      'site': 'vbpl.vn',
    });
    expect(citation.isWeb, isTrue);

    await pump(tester, citation);

    expect(find.text('Web source · vbpl.vn'), findsOneWidget);
    expect(find.byKey(const Key('citation.openWebSource')), findsOneWidget);
    expect(find.byKey(const Key('citation.openDocument')), findsNothing);
  });

  testWidgets('a document source still opens the document', (tester) async {
    final citation = Citation.fromJson({
      'index': 1,
      'content': 'Điều 651 ...',
      'document_title': 'Bộ luật Dân sự',
      'document_id': 12,
    });
    expect(citation.isWeb, isFalse);

    await pump(tester, citation);

    expect(find.byKey(const Key('citation.openDocument')), findsOneWidget);
    expect(find.byKey(const Key('citation.openWebSource')), findsNothing);
  });
}
