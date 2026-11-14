import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/home/all_services_sheet.dart';
import 'package:legalmate/widgets/home/arc_service_carousel.dart';
import 'package:legalmate/widgets/home/quick_actions_card.dart';

// The home's curved service carousel: every service shows, tapping the
// one in the middle (or a side one) runs it, swiping moves the middle,
// and "See all" lists them all in a sheet whose tiles run them too.
void main() {
  late List<String> ran;

  List<QuickAction> services() => [
    for (final (id, icon) in [
      ('instant', Icons.bolt_rounded),
      ('book', Icons.event_available_rounded),
      ('assistant', Icons.auto_awesome_rounded),
      ('consultations', Icons.event_note_rounded),
      ('messages', Icons.forum_rounded),
      ('wallet', Icons.account_balance_wallet_rounded),
    ])
      QuickAction(
        key: Key('svc.$id'),
        icon: icon,
        label: 'Service $id',
        onTap: () => ran.add(id),
      ),
  ];

  Future<void> pump(WidgetTester tester) async {
    tester.view
      ..physicalSize = const Size(1206, 2622)
      ..devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    final actions = services();
    await tester.pumpWidget(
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
        home: Scaffold(
          body: Builder(
            builder: (context) => ListView(
              // The page's side margins the carousel breaks out of.
              padding: const EdgeInsets.fromLTRB(16, 80, 16, 0),
              children: [
                ArcServiceCarousel(
                  actions: actions,
                  onSeeAll: () => AllServicesSheet.show(context, actions),
                ),
              ],
            ),
          ),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  setUp(() => ran = []);

  Future<void> runAll(WidgetTester tester) async {
    await pump(tester);
    // The middle one and two either side are on screen.
    for (final id in ['instant', 'book', 'assistant', 'messages', 'wallet']) {
      expect(find.text('Service $id'), findsOneWidget, reason: id);
    }

    await tester.tap(find.byKey(const Key('svc.instant')));
    await tester.tap(find.byKey(const Key('svc.book')));
    expect(ran, ['instant', 'book']);

    // A swipe of one step puts the next service in the middle.
    final carousel = find.byKey(const Key('home.services'));
    final step = tester.getSize(carousel).width * 0.23;
    await tester.drag(carousel, Offset(-step, 0));
    await tester.pumpAndSettle();
    final middle = tester.getSize(carousel).width / 2;
    expect(
      tester.getCenter(find.byKey(const Key('svc.book'))).dx,
      moreOrLessEquals(middle, epsilon: 1),
    );

    await tester.tap(find.byKey(const Key('home.services.seeAll')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home.servicesSheet')), findsOneWidget);
    expect(find.text('All services'), findsOneWidget);

    await tester.tap(find.byKey(const Key('home.servicesSheet.5')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('home.servicesSheet')), findsNothing);
    expect(ran, ['instant', 'book', 'wallet']);
  }

  testWidgets('shows the services, runs them, opens all in a sheet', runAll);

  testWidgets('the same on iOS', (tester) async {
    debugDefaultTargetPlatformOverride = TargetPlatform.iOS;
    try {
      await runAll(tester);
    } finally {
      debugDefaultTargetPlatformOverride = null;
    }
  });
}
