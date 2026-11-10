import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/preferences_state.dart';
import 'package:legalmate/state/thinking_level_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

void main() {
  Map<String, dynamic> level(int id, int words, {bool isDefault = false}) => {
    'id': id,
    'key': 'k$id',
    'labelVi': 'Mức $id',
    'labelEn': 'Level $id',
    'targetWords': words,
    'isDefault': isDefault,
    'isMostUsed': id == 2,
  };

  Future<ProviderContainer> start() async {
    final backend = FakeBackend()
      ..on(
        'GET /thinking-levels',
        (_) => FakeResponse.ok([
          level(3, 900),
          level(1, 150),
          level(2, 400, isDefault: true),
        ]),
      );
    final container = testContainer(backend, MemorySessionStore());
    addTearDown(container.dispose);
    container.read(thinkingLevelProvider);
    await pumpEventQueue();
    return container;
  }

  test('sorts the levels and picks the default the first time', () async {
    final container = await start();
    final state = container.read(thinkingLevelProvider);

    expect(state.options.map((o) => o.id), [1, 2, 3]);
    expect(state.selectedId, 2);
    expect(state.options[1].isMostUsed, isTrue);
  });

  test(
    'remembers the choice; a level gone falls back to the default',
    () async {
      var container = await start();
      await container.read(thinkingLevelProvider.notifier).select(3);
      expect(
        container
            .read(sharedPreferencesProvider)
            .getInt('assistant.thinkingLevel'),
        3,
      );

      container = await start();
      expect(container.read(thinkingLevelProvider).selectedId, 3);

      await container
          .read(sharedPreferencesProvider)
          .setInt('assistant.thinkingLevel', 99);
      container = await start();
      expect(container.read(thinkingLevelProvider).selectedId, 2);
    },
  );
}
