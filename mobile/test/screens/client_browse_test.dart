import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/app.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/services/session_store.dart';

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

  Future<void> pumpApp(WidgetTester tester) async {
    // A phone width, tall enough to show whole screens without scrolling.
    tester.view
      ..physicalSize = const Size(1080, 7000)
      ..devicePixelRatio = 2.625;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      ProviderScope(
        overrides: testOverrides(backend, store),
        child: const LegalMateApp(),
      ),
    );
    await tester.pumpAndSettle();
  }

  Map<String, dynamic> lastLawyersQuery() =>
      backend.requestsTo('GET /lawyers').last.queryParameters;

  testWidgets('home lists the top lawyers, by practice area', (tester) async {
    await pumpApp(tester);

    expect(find.text('Lawyer Le Hoang Nam'), findsOneWidget);
    expect(find.text('Available now'), findsOneWidget);
    expect(find.text('From ₫300,000'), findsNWidgets(2));

    // Past the screen edge in the chips row.
    final landLaw = find.ancestor(
      of: find.text('Land law', skipOffstage: false),
      matching: find.byType(ChoiceChip, skipOffstage: false),
    );
    await tester.ensureVisible(landLaw);
    await tester.pumpAndSettle();
    await tester.tap(landLaw);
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
    expect(lastLawyersQuery(), containsPair('availableNow', true));
    expect(find.text('2 lawyers'), findsOneWidget);
  });

  testWidgets('filters and sort go to the backend', (tester) async {
    await pumpApp(tester);
    await tester.tap(find.text('Lawyers').last);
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
    await tester.tap(find.text('Price: low to high').last);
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
            for (var i = 0; i < (page == 1 ? 5 : 2); i++)
              reviewJson(page * 10 + i),
          ],
          page: page,
          total: 7,
          limit: 5,
        );
      });
    await pumpApp(tester);

    await tester.tap(find.byKey(const Key('lawyer.lawyer-a')));
    await tester.pumpAndSettle();

    expect(find.text('HCMC Bar Association'), findsOneWidget);
    expect(find.text('Quick criminal question'), findsWidgets);
    expect(find.text('Instant consultation'), findsOneWidget);
    expect(find.text('Defence lawyer'), findsOneWidget);

    expect(find.textContaining('review 1'), findsNWidgets(5));
    await tester.tap(find.byKey(const Key('profile.moreReviews')));
    await tester.pumpAndSettle();
    expect(find.textContaining('review 2'), findsNWidgets(2));
    expect(find.byKey(const Key('profile.moreReviews')), findsNothing);

    await tester.tap(find.byKey(const Key('profile.book')));
    await tester.pump();
    expect(find.textContaining('Booking in the app is coming'), findsOneWidget);
  });

  testWidgets('the assistant asks to sign in first', (tester) async {
    await pumpApp(tester);
    await tester.tap(find.text('AI assistant').last);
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
    await tester.tap(find.text('AI assistant').last);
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

    await tester.tap(find.widgetWithText(ActionChip, '[1]'));
    await tester.pumpAndSettle();
    expect(find.text('Article 173. Theft of property...'), findsOneWidget);
  });
}
