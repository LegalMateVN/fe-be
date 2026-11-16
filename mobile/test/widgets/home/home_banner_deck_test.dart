import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/home/home_banner_deck.dart';
import 'package:legalmate/widgets/home/home_promo_card.dart';

// The home's banner deck: the first banner is in front and its shortcuts
// work, a long swipe either way brings the next one forward (looping), and
// a short one springs back.
void main() {
  late List<String> ran;

  Future<void> pump(WidgetTester tester) async {
    tester.view
      ..physicalSize = const Size(1206, 2622)
      ..devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    ran = [];
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(
          backgroundColor: Colors.red,
          body: Padding(
            padding: const EdgeInsets.all(16),
            child: HomeBannerDeck(
              banners: [
                for (final id in ['one', 'two', 'three'])
                  HomeBanner(
                    title: 'Banner $id',
                    subtitle: 'About $id',
                    image: 'assets/images/banner-1.jpg',
                    color: Colors.indigo,
                    background: Colors.white,
                    actions: [
                      PromoAction(
                        'Go $id',
                        () => ran.add(id),
                        key: Key('go.$id'),
                      ),
                    ],
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  // The banner in front: the only one taking taps.
  String front(WidgetTester tester) => tester
      .widgetList<HomePromoCard>(find.byType(HomePromoCard))
      .last
      .banner
      .title;

  testWidgets('the first banner is in front and its shortcut runs', (
    tester,
  ) async {
    await pump(tester);
    expect(front(tester), 'Banner one');
    await tester.tap(find.byKey(const Key('go.one')));
    expect(ran, ['one']);
  });

  testWidgets('swiping either way brings the next banner, looping', (
    tester,
  ) async {
    await pump(tester);
    await tester.drag(find.text('Banner one'), const Offset(-250, 0));
    await tester.pumpAndSettle();
    expect(front(tester), 'Banner two');
    await tester.drag(find.text('Banner two').last, const Offset(250, 0));
    await tester.pumpAndSettle();
    expect(front(tester), 'Banner three');
    await tester.drag(find.text('Banner three').last, const Offset(-250, 0));
    await tester.pumpAndSettle();
    expect(front(tester), 'Banner one');
  });

  testWidgets('a short swipe springs back', (tester) async {
    await pump(tester);
    await tester.timedDrag(
      find.text('Banner one'),
      const Offset(-40, 0),
      const Duration(milliseconds: 500),
    );
    await tester.pumpAndSettle();
    expect(front(tester), 'Banner one');
  });
}
