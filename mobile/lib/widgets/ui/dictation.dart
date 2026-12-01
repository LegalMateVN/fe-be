import 'package:flutter/widgets.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/device_input_service.dart';
import '../../state/composer_state.dart';
import 'dialogs.dart';

// Dictation into a text box (the phone's speech to text, voiceInputProvider),
// shared by the assistant's composer and the consultation chat's: what is
// said goes after what the box already holds, and a failure says why.
mixin DictationMixin<T extends ConsumerStatefulWidget> on ConsumerState<T> {
  bool _listening = false;
  // The text before dictation started; recognized words go after it.
  String _base = '';
  // Kept from the start: stopDictation also runs from dispose(), where ref
  // may no longer be read.
  VoiceInput? _voice;

  bool get listening => _listening;

  Future<void> toggleDictation(TextEditingController controller) async {
    final l10n = AppLocalizations.of(context);
    final voice = ref.read(voiceInputProvider);
    _voice = voice;
    if (_listening) {
      await voice.stop();
      if (mounted) setState(() => _listening = false);
      return;
    }
    _base = controller.text.trimRight();
    final error = await voice.start(
      languageCode: l10n.localeName,
      onText: (words) {
        final text = [_base, words].where((s) => s.isNotEmpty).join(' ');
        controller.value = TextEditingValue(
          text: text,
          selection: TextSelection.collapsed(offset: text.length),
        );
      },
      onStopped: () {
        if (mounted) setState(() => _listening = false);
      },
    );
    if (!mounted) return;
    if (error != null) {
      showToast(
        context,
        error == VoiceError.permissionDenied
            ? l10n.voicePermissionDenied
            : error == VoiceError.unavailable
            ? l10n.voiceUnavailable
            : l10n.voiceError,
      );
      return;
    }
    setState(() => _listening = true);
  }

  // Before sending, and when the box goes away.
  void stopDictation() {
    if (!_listening) return;
    _voice?.stop();
    _listening = false;
  }
}
