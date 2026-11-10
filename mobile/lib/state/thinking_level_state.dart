import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/chat.dart';
import '../services/core/api_exception.dart';
import 'assistant_state.dart';
import 'preferences_state.dart';

class ThinkingLevelState {
  const ThinkingLevelState({this.options = const [], this.selectedId});

  // Sorted from the shortest to the deepest answer.
  final List<ThinkingLevel> options;
  final int? selectedId;

  ThinkingLevel? get selected =>
      options.where((o) => o.id == selectedId).firstOrNull;
}

final thinkingLevelProvider =
    NotifierProvider<ThinkingLevelController, ThinkingLevelState>(
      ThinkingLevelController.new,
    );

// The composer's "thinking level", as frontend/store/thinking-level-store:
// the list always comes fresh from the backend (the admin edits it), only
// the choice is remembered on the device. A remembered level that is gone
// falls back to the default one.
class ThinkingLevelController extends Notifier<ThinkingLevelState> {
  static const _key = 'assistant.thinkingLevel';

  @override
  ThinkingLevelState build() {
    Future.microtask(load);
    return ThinkingLevelState(
      selectedId: ref.read(sharedPreferencesProvider).getInt(_key),
    );
  }

  Future<void> load() async {
    try {
      final options = [...await ref.read(chatServiceProvider).thinkingLevels()]
        ..sort((a, b) => a.targetWords.compareTo(b.targetWords));
      final valid = options.any((o) => o.id == state.selectedId);
      final fallback =
          options.where((o) => o.isDefault).firstOrNull ?? options.firstOrNull;
      state = ThinkingLevelState(
        options: options,
        selectedId: valid ? state.selectedId : fallback?.id,
      );
    } on ApiException {
      // No picker without levels; the backend then uses its default.
    }
  }

  Future<void> select(int id) async {
    state = ThinkingLevelState(options: state.options, selectedId: id);
    await ref.read(sharedPreferencesProvider).setInt(_key, id);
  }
}
