import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'preferences_state.dart';

// What the chat composer's voice button does: record a voice message, or
// turn what is said into text in the box. The choice is remembered on the
// device for the next time.
enum VoiceMode { recording, dictation }

final voiceModeProvider = NotifierProvider<VoiceModeController, VoiceMode>(
  VoiceModeController.new,
);

class VoiceModeController extends Notifier<VoiceMode> {
  static const _key = 'chat.voiceMode';

  @override
  VoiceMode build() {
    final saved = ref.read(sharedPreferencesProvider).getString(_key);
    return VoiceMode.values.where((m) => m.name == saved).firstOrNull ??
        VoiceMode.recording;
  }

  Future<void> select(VoiceMode mode) async {
    state = mode;
    await ref.read(sharedPreferencesProvider).setString(_key, mode.name);
  }
}
