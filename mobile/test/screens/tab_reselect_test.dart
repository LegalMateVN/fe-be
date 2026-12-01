import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/services/core/session_store.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// Tapping the open tab again scrolls its page to the top and loads it
// again; coming back from another tab keeps the page as it was.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  setUp(() {
    backend = FakeBackend();
    stubCatalog(
      backend,
      lawyers: [
        for (var i = 0; i < 12; i++)
          lawyerJson(slug: 'lawyer-$i', name: 'Lawyer $i'),
      ],
    );
    store = MemorySessionStore();
  });

  int lawyerSearches() => backend
      .requestsTo('GET /lawyers')
      .where((r) => r.queryParameters['limit'] != 6) // not home's top list
      .length;

  // The scroll position of the list holding `finder`.
  ScrollPosition scrollOf(WidgetTester tester, Finder finder) =>
      Scrollable.of(tester.element(finder.first)).position;

  testWidgets('the Lawyers tab tapped again scrolls up and reloads', (
    tester,
  ) async {
    await pumpTestApp(tester, backend, store);
    await tester.tap(find.byKey(const Key('nav.Lawyers')));
    await tester.pumpAndSettle();
    final loaded = lawyerSearches();
    expect(loaded, greaterThan(0));

    final card = find.textContaining('Lawyer 1', findRichText: true);
    final list = scrollOf(tester, card);
    await tester.drag(card.first, const Offset(0, -300));
    await tester.pumpAndSettle();
    expect(list.pixels, greaterThan(0));

    // Away and back: same place, nothing fetched.
    await tester.tap(find.byKey(const Key('nav.Home')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('nav.Lawyers')));
    await tester.pumpAndSettle();
    expect(list.pixels, greaterThan(0));
    expect(lawyerSearches(), loaded);

    // Again while open: top, and fetched again.
    await tester.tap(find.byKey(const Key('nav.Lawyers')));
    await tester.pumpAndSettle();
    expect(list.pixels, 0);
    expect(lawyerSearches(), greaterThan(loaded));
  });

  testWidgets('the Home tab tapped again scrolls up and reloads', (
    tester,
  ) async {
    await pumpTestApp(tester, backend, store);
    int topLists() => backend
        .requestsTo('GET /lawyers')
        .where((r) => r.queryParameters['limit'] == 6)
        .length;
    final loaded = topLists();

    final page = scrollOf(tester, find.byKey(const Key('home.instant')));
    await tester.drag(find.byType(ListView).first, const Offset(0, -400));
    await tester.pumpAndSettle();
    expect(page.pixels, greaterThan(0));

    await tester.tap(find.byKey(const Key('nav.Home')));
    await tester.pumpAndSettle();
    expect(page.pixels, 0);
    expect(topLists(), greaterThan(loaded));
  });
}
