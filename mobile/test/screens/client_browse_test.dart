import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/services/core/session_store.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// The client's read-only screens on a fake backend (the test device speaks
// English).
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  final areas = [
    areaJson(2, 'Criminal law', 'hinh-su'),
    areaJson(4, 'Land law', 'dat-dai'),
  ];

  Map<String, dynamic> profileJson() => {
    ...lawyerJson(),
    'barAssociation': 'HCMC Bar Association',
    'isAcceptingRequests': true,
    'memberSince': '2025-11-24T06:17:03.445Z',
    'experiences': [
      {
        'id': 1,
        'type': 'work',
        'title': 'Defence lawyer',
        'organization': 'Hoang Nam Law',
        'address': '120 Dien Bien Phu',
        'fromDate': '2008-05-01',
        'toDate': null,
      },
    ],
    'services': [
      {
        'id': 10,
        'name': 'Quick criminal question',
        'description': 'Your rights and the next steps.',
        'allowsCall': false,
        'durationMinutes': 30,
        'price': 300000,
        'allowScheduled': true,
        'allowInstant': true,
        'practiceArea': areas.first,
      },
    ],
    'ratingBreakdown': {'1': 0, '2': 0, '3': 0, '4': 2, '5': 10},
    'commentedReviewCount': 9,
  };

  Map<String, dynamic> reviewJson(int id) => {
    'id': id,
    'rating': 5,
    'comment': 'Clear and quick, review $id',
    'createdAt': '2026-10-0${id % 9 + 1}T08:00:00.000Z',
    'reviewerName': 'Nguyen V. A.',
    'serviceName': 'Quick criminal question',
    'channel': 'chat',
  };

  setUp(() {
    backend = FakeBackend();
    stubCatalog(
      backend,
      lawyers: [
        lawyerJson(),
        lawyerJson(
          slug: 'lawyer-b',
          name: 'Tran Thi B',
          status: 'available_now',
        ),
      ],
      areas: areas,
    );
    store = MemorySessionStore();
  });

  // Tall enough to show whole pages without scrolling.
  Future<void> pumpApp(WidgetTester tester) =>
      pumpTestApp(tester, backend, store, height: 2667);

  Map<String, dynamic> lastLawyersQuery() =>
      backend.requestsTo('GET /lawyers').last.queryParameters;

  testWidgets('home lists the top lawyers, by practice area', (tester) async {
    await pumpApp(tester);

    expect(find.text('Lawyer Le Hoang Nam'), findsOneWidget);
    expect(find.text('Available now'), findsOneWidget);
    expect(find.text('From ₫300,000'), findsNWidgets(2));

    // Further along the sideways chip row.
    await tester.ensureVisible(find.byKey(const Key('home.area.dat-dai')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('home.area.dat-dai')));
    await tester.pumpAndSettle();
    expect(lastLawyersQuery(), containsPair('practiceArea', 'dat-dai'));
    expect(lastLawyersQuery(), containsPair('limit', 6));
  });

  testWidgets('"Consult now" opens the search on lawyers available now', (
    tester,
  ) async {
    await pumpApp(tester);

    await tester.tap(find.byKey(const Key('home.instant')));
    await tester.pumpAndSettle();

    expect(find.text('Find a lawyer'), findsOneWidget);
    // The quick chip shows the filter is on.
    expect(find.byKey(const Key('lawyers.chip.now')), findsOneWidget);
    expect(lastLawyersQuery(), containsPair('availableNow', true));
    expect(find.textContaining('2 lawyers'), findsOneWidget);
  });

  testWidgets('filters and sort go to the backend', (tester) async {
    await pumpApp(tester);
    await tester.tap(find.byKey(const Key('nav.Lawyers')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('lawyers.filters')));
    await tester.pumpAndSettle();
    await tester.tap(find.text('4.5 stars and up'));
    await tester.tap(find.text('Under ₫300,000'));
    await tester.pump();
    await tester.tap(find.byKey(const Key('filters.apply')));
    await tester.pumpAndSettle();

    expect(lastLawyersQuery(), containsPair('minRating', 4.5));
    expect(lastLawyersQuery(), containsPair('maxPrice', 300000));
    expect(find.text('2'), findsOneWidget); // the filter badge

    await tester.tap(find.byKey(const Key('lawyers.sort')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('sort.price_asc')));
    await tester.pumpAndSettle();
    expect(lastLawyersQuery(), containsPair('sort', 'price_asc'));
    expect(lastLawyersQuery(), containsPair('minRating', 4.5));

    await tester.enterText(find.byKey(const Key('lawyers.search')), 'Tran');
    await tester.pump(const Duration(milliseconds: 500));
    await tester.pumpAndSettle();
    expect(lastLawyersQuery(), containsPair('search', 'Tran'));
  });

  testWidgets('a lawyer profile shows services, experience and reviews', (
    tester,
  ) async {
    backend
      ..on('GET /lawyers/lawyer-a', (_) => FakeResponse.ok(profileJson()))
      ..on('GET /lawyers/lawyer-a/reviews', (request) {
        final page = request.queryParameters['page'] as int;
        return pagedResponse(
          [
            for (var i = 0; i < (page == 1 ? 10 : 2); i++)
              reviewJson(page * 100 + i),
          ],
          page: page,
          total: 12,
          limit: 10,
        );
      });
    await pumpApp(tester);

    await tester.tap(find.byKey(const Key('lawyer.lawyer-a')));
    await tester.pumpAndSettle();

    expect(find.text('HCMC Bar Association'), findsOneWidget);
    expect(find.text('Quick criminal question'), findsWidgets);
    expect(find.text('Instant consultation'), findsOneWidget);
    expect(find.text('Defence lawyer'), findsOneWidget);

    // The newest few, then the reviews page.
    expect(find.textContaining('review 1'), findsNWidgets(3));
    expect(find.text('See all reviews (12)'), findsOneWidget);

    // A guest is asked to sign in on the booking page.
    await tester.tap(find.byKey(const Key('profile.book')));
    await tester.pumpAndSettle();
    expect(
      find.text('Sign in to book a consultation with a lawyer.'),
      findsOneWidget,
    );
  });

  testWidgets('the assistant asks to sign in first', (tester) async {
    await pumpApp(tester);
    await tester.tap(find.byKey(const Key('nav.AI')));
    await tester.pumpAndSettle();

    expect(
      find.text('Sign in to ask the AI assistant and keep your conversations.'),
      findsOneWidget,
    );
  });

  testWidgets('the assistant streams an answer with sources and lawyers', (
    tester,
  ) async {
    store.session = StoredSession(
      refreshToken: 'refresh-0',
      user: AuthUser.fromJson(userJson()),
    );
    backend
      ..on('POST /auth/refresh', (_) => FakeResponse.ok(sessionJson()))
      ..on(
        'GET /chats/sessions',
        (_) =>
            FakeResponse.ok({'pinned': [], 'recent': [], 'nextCursor': null}),
      )
      ..on('GET /legal-topics', (_) => FakeResponse.ok(const []))
      ..on(
        'POST /chats/sessions',
        (_) => FakeResponse.ok({'id': 5, 'slug': 's5', 'title': ''}),
      )
      ..on(
        'POST /chats/sessions/5/messages/stream',
        (_) => const FakeResponse.sse([
          {
            'type': 'citations',
            'citations': [
              {
                'index': 1,
                'content': 'Article 173. Theft of property...',
                'document_title': 'Criminal Code',
                'article': 'Article 173',
              },
            ],
          },
          {'type': 'chunk', 'text': 'Theft is **a crime** [[1]].'},
          {
            'type': 'message_saved',
            'messageId': 'm1',
            'status': 'no_context',
            'practiceArea': 'hinh-su',
          },
          {'type': 'title_done', 'title': 'Theft'},
        ]),
      );
    await pumpApp(tester);
    await tester.tap(find.byKey(const Key('nav.AI')));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('assistant.input')),
      'Is theft a crime?',
    );
    await tester.pump();
    await tester.tap(find.byKey(const Key('assistant.send')));
    await tester.pumpAndSettle();

    expect(find.text('Is theft a crime?'), findsOneWidget);
    expect(find.textContaining('Theft is'), findsOneWidget);
    expect(find.text('Theft'), findsOneWidget); // the conversation's title
    expect(find.byKey(const Key('answer.suggestions')), findsOneWidget);
    expect(find.text('Criminal law lawyers who can help'), findsOneWidget);
    expect(
      backend.requestsTo('GET /lawyers').last.queryParameters,
      containsPair('practiceArea', 'hinh-su'),
    );

    await tester.tap(find.byKey(const Key('citation.1')));
    await tester.pumpAndSettle();
    expect(find.text('Article 173. Theft of property...'), findsOneWidget);
  });

  group('reviews page', () {
    // The last query the reviews list was read with.
    Map<String, dynamic> lastReviewsQuery() => backend
        .requestsTo('GET /lawyers/lawyer-a/reviews')
        .last
        .queryParameters;

    setUp(() {
      backend
        ..on('GET /lawyers/lawyer-a', (_) => FakeResponse.ok(profileJson()))
        ..on('GET /lawyers/lawyer-a/reviews', (request) {
          final query = request.queryParameters;
          // Nothing matches a search: the empty state shows.
          final none = query.containsKey('q');
          return pagedResponse(
            none ? const [] : [reviewJson(query['rating'] as int? ?? 7)],
            page: 1,
            total: none ? 0 : 1,
            limit: 10,
          );
        });
    });

    Future<void> openReviews(WidgetTester tester) async {
      await pumpApp(tester);
      await tester.tap(find.byKey(const Key('lawyer.lawyer-a')));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byKey(const Key('profile.allReviews')));
      await tester.tap(find.byKey(const Key('profile.allReviews')));
      await tester.pumpAndSettle();
    }

    testWidgets('narrows by comment, stars and words, and orders', (
      tester,
    ) async {
      await openReviews(tester);

      expect(find.text('Reviews'), findsWidgets);
      expect(find.text('(12)'), findsOneWidget);
      expect(find.text('(9)'), findsOneWidget);
      // 12 of 12 gave 4 or 5 stars.
      expect(find.textContaining('100% of clients satisfied'), findsOneWidget);

      await tester.tap(find.byKey(const Key('reviews.filter.withComment')));
      await tester.pumpAndSettle();
      expect(lastReviewsQuery(), containsPair('withComment', 'true'));

      await tester.tap(find.byKey(const Key('reviews.filter.stars')));
      await tester.pumpAndSettle();
      // No 1-star review: nothing to pick there.
      expect(
        tester
            .widget<ListTile>(find.byKey(const Key('reviews.stars.1')))
            .enabled,
        isFalse,
      );
      await tester.tap(find.byKey(const Key('reviews.stars.5')));
      await tester.pumpAndSettle();
      expect(lastReviewsQuery(), containsPair('rating', 5));
      expect(lastReviewsQuery(), containsPair('withComment', 'true'));
      expect(find.text('5 stars'), findsOneWidget);

      await tester.tap(find.byKey(const Key('reviews.sort.lowest')));
      await tester.pumpAndSettle();
      expect(lastReviewsQuery(), containsPair('sort', 'lowest'));

      await tester.enterText(
        find.byKey(const Key('reviews.search')),
        'tận tâm',
      );
      await tester.pump(const Duration(milliseconds: 500));
      await tester.pumpAndSettle();
      expect(lastReviewsQuery(), containsPair('q', 'tận tâm'));
      expect(find.text('No matching reviews'), findsOneWidget);

      // Clearing keeps the order, drops the rest.
      await tester.tap(find.byKey(const Key('reviews.clear')));
      await tester.pumpAndSettle();
      expect(lastReviewsQuery(), {'page': 1, 'limit': 10, 'sort': 'lowest'});
    });

    testWidgets('a bar of the profile opens the page on that many stars', (
      tester,
    ) async {
      await pumpApp(tester);
      await tester.tap(find.byKey(const Key('lawyer.lawyer-a')));
      await tester.pumpAndSettle();
      await tester.ensureVisible(find.byKey(const Key('rating.bar.4')));
      await tester.tap(find.byKey(const Key('rating.bar.4')));
      await tester.pumpAndSettle();

      expect(lastReviewsQuery(), containsPair('rating', 4));
      expect(find.text('4 stars'), findsOneWidget);
    });
  });
}
