import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/lawyer_query.dart';
import 'package:legalmate/state/lawyer_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

void main() {
  late FakeBackend backend;
  late ProviderContainer container;

  setUp(() {
    backend = FakeBackend();
    container = testContainer(backend, MemorySessionStore());
  });

  tearDown(() => container.dispose());

  LawyerSearchState state() => container.read(lawyerSearchProvider);
  LawyerSearchController controller() =>
      container.read(lawyerSearchProvider.notifier);

  List<Map<String, dynamic>> lawyers(int from, int count) => [
    for (var i = from; i < from + count; i++) lawyerJson(slug: 'l$i'),
  ];

  test('loads the first page, then the next ones as asked', () async {
    backend.on('GET /lawyers', (request) {
      final page = request.queryParameters['page'] as int;
      return pagedResponse(
        lawyers((page - 1) * 12, page == 1 ? 12 : 3),
        page: page,
        total: 15,
      );
    });

    container.read(lawyerSearchProvider);
    await pumpEventQueue();
    expect(state().items, hasLength(12));
    expect(state().hasMore, isTrue);
    expect(state().total, 15);

    await controller().loadMore();
    expect(state().items.map((l) => l.slug).last, 'l14');
    expect(state().hasMore, isFalse);

    await controller().loadMore();
    expect(backend.requestsTo('GET /lawyers'), hasLength(2));
  });

  test(
    'sends the query and drops an older answer that comes back late',
    () async {
      final slow = Completer<FakeResponse>();
      backend.on('GET /lawyers', (request) {
        final area = request.queryParameters['practiceArea'];
        if (area == 'dat-dai') return pagedResponse(lawyers(100, 1));
        return slow.future;
      });

      container.read(lawyerSearchProvider);
      await pumpEventQueue();
      await controller().search(const LawyerQuery(practiceArea: 'dat-dai'));
      slow.complete(pagedResponse(lawyers(0, 5)));
      await pumpEventQueue();

      expect(state().query.practiceArea, 'dat-dai');
      expect(state().items.single.slug, 'l100');
      expect(
        backend.requestsTo('GET /lawyers').last.queryParameters,
        containsPair('practiceArea', 'dat-dai'),
      );
    },
  );

  test('a failed search keeps the error for the retry button', () async {
    backend.on('GET /lawyers', (_) => throw FakeBackend.networkDown);

    container.read(lawyerSearchProvider);
    await pumpEventQueue();

    expect(state().loading, isFalse);
    expect(state().error?.isNetworkError, isTrue);
  });
}
