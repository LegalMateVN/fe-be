import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/voice_mode_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// The voice button's icon for each mode: a microphone records a voice
// message, a speaking head turns speech into text in the box.
IconData voiceModeIcon(VoiceMode mode) => switch (mode) {
  VoiceMode.recording => Icons.mic_none_rounded,
  VoiceMode.dictation => Icons.record_voice_over_outlined,
};

// The panel the composer's voice button opens, in place of the keyboard
// (like the emoji panel): a toggle between sending a recording and sending
// what is said as text, and the big button that starts it.
class VoicePanel extends StatelessWidget {
  const VoicePanel({
    super.key,
    required this.mode,
    required this.listening,
    required this.onMode,
    required this.onAction,
  });

  final VoiceMode mode;
  // Dictating right now: the big button stops it.
  final bool listening;
  final ValueChanged<VoiceMode> onMode;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final hint = listening
        ? l10n.chatVoiceTapToStop
        : mode == VoiceMode.recording
        ? l10n.chatVoiceTapToRecord
        : l10n.chatVoiceTapToSpeak;

    Widget option(VoiceMode value, String label) {
      final selected = value == mode;
      return Expanded(
        child: Material(
          color: selected ? p.surface : Colors.transparent,
          borderRadius: BorderRadius.circular(Radii.lg),
          child: InkWell(
            key: Key('chat.voiceMode.${value.name}'),
            borderRadius: BorderRadius.circular(Radii.lg),
            onTap: listening ? null : () => onMode(value),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: Space.xs,
                vertical: Space.xs,
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(
                    voiceModeIcon(value),
                    size: 18,
                    color: selected ? p.brand : p.textSecondary,
                  ),
                  const SizedBox(width: Space.xxs),
                  Flexible(
                    child: Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: theme.textTheme.labelLarge?.copyWith(
                        color: selected ? p.textPrimary : p.textSecondary,
                        fontWeight: selected
                            ? FontWeight.w600
                            : FontWeight.w500,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      key: const Key('chat.voicePanel'),
      height: 220,
      padding: const EdgeInsets.all(Space.sm),
      decoration: BoxDecoration(
        color: p.surface,
        border: Border(top: BorderSide(color: p.border)),
      ),
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.all(3),
            decoration: BoxDecoration(
              color: p.surfaceMuted,
              borderRadius: BorderRadius.circular(Radii.lg),
            ),
            child: Row(
              children: [
                option(VoiceMode.recording, l10n.chatVoiceModeRecording),
                option(VoiceMode.dictation, l10n.chatVoiceModeText),
              ],
            ),
          ),
          const Spacer(),
          Material(
            color: onAction == null ? p.surfaceMuted : p.brand,
            shape: const CircleBorder(),
            child: InkWell(
              key: const Key('chat.voiceAction'),
              customBorder: const CircleBorder(),
              onTap: onAction,
              child: SizedBox.square(
                dimension: 76,
                child: Icon(
                  listening ? Icons.stop_rounded : voiceModeIcon(mode),
                  size: 36,
                  color: p.onBrand,
                ),
              ),
            ),
          ),
          const SizedBox(height: Space.sm),
          Text(
            hint,
            key: const Key('chat.voiceHint'),
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyMedium?.copyWith(color: p.textSecondary),
          ),
          const Spacer(),
        ],
      ),
    );
  }
}
