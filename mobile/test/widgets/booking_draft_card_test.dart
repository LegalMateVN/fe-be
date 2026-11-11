import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:go_router/go_router.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/models/booking.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/assistant/booking_draft_card.dart';

// The AI assistant's booking draft opens the booking page prefilled with
// it (step 9c on the web).
void main() {
  BookingDraft draft({int? serviceId = 10}) => BookingDraft.fromJson({
    'lawyerSlug': 'lawyer-a',
    'lawyerName': 'Le Hoang Nam',
    'serviceId': serviceId,
    'serviceName': 'Quick question',
    'durationMinutes': 30,
    'price': 300000,
    'mode': 'scheduled',
    'startAt': '2026-11-13T02:00:00.000Z',
    'problemDescription': 'My landlord keeps the deposit.',
  })!;

  // The card, and where its button went.
  Future<ValueNotifier<Uri?>> pump(WidgetTester tester, BookingDraft d) async {
    final opened = ValueNotifier<Uri?>(null);
    final router = GoRouter(
      routes: [
        GoRoute(
          path: '/',
          builder: (_, _) => Scaffold(body: BookingDraftCard(draft: d)),
        ),
        GoRoute(
          path: '/lawyers/:slug',
          builder: (_, state) {
            opened.value = state.uri;
            return const SizedBox();
          },
          routes: [
            GoRoute(
              path: 'book',
              builder: (_, state) {
                opened.value = state.uri;
                return const SizedBox();
              },
            ),
          ],
        ),
      ],
    );
    addTearDown(router.dispose);
    await tester.pumpWidget(
      MaterialApp.router(
        theme: AppTheme.light(),
        locale: const Locale('en'),
        supportedLocales: AppLocalizations.supportedLocales,
        localizationsDelegates: const [
          AppLocalizations.delegate,
          GlobalMaterialLocalizations.delegate,
          GlobalWidgetsLocalizations.delegate,
          GlobalCupertinoLocalizations.delegate,
        ],
        routerConfig: router,
      ),
    );
    return opened;
  }

  testWidgets('opens the booking form with the draft filled in', (
    tester,
  ) async {
    final opened = await pump(tester, draft());
    expect(find.text('Open the booking form'), findsOneWidget);

    await tester.tap(find.byKey(const Key('answer.bookingDraft.open')));
    await tester.pumpAndSettle();

    final uri = opened.value!;
    expect(uri.path, '/lawyers/lawyer-a/book');
    final prefill = BookingPrefill.fromQuery(uri.queryParameters)!;
    expect(prefill.serviceId, 10);
    expect(prefill.startAt, DateTime.utc(2026, 11, 13, 2));
    expect(prefill.problem, 'My landlord keeps the deposit.');
  });

  testWidgets('opens the profile when the draft names no service', (
    tester,
  ) async {
    final opened = await pump(tester, draft(serviceId: null));
    expect(find.text("See the lawyer's profile"), findsOneWidget);

    await tester.tap(find.byKey(const Key('answer.bookingDraft.open')));
    await tester.pumpAndSettle();

    expect(opened.value!.path, '/lawyers/lawyer-a');
  });
}
