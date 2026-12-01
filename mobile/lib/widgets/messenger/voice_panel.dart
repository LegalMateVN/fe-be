import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/voice_mode_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// The voice button's icon for each mode, as on Zalo: a microphone records
// a voice message; the same microphone with an "A" turns speech into text.
class VoiceModeIcon extends StatelessWidget {
  const VoiceModeIcon({
    super.key,
    required this.mode,
    this.size = 24,
    this.color,
  });

  final VoiceMode mode;
  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final mic = Icon(Icons.mic_none_rounded, size: size, color: color);
    if (mode == VoiceMode.recording) return mic;
    return SizedBox.square(
      dimension: size,
      child: Stack(
        clipBehavior: Clip.none,
        children: [
          Positioned(left: -size * 0.12, top: 0, child: mic),
          Positioned(
            right: -size * 0.12,
            top: -size * 0.08,
            child: Text(
              'A',
              style: TextStyle(
                fontSize: size * 0.5,
                height: 1,
                fontWeight: FontWeight.w700,
                color: color ?? IconTheme.of(context).color,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

// The panel the composer's voice button opens, in place of the keyboard
// (like the emoji panel, laid out as Zalo's): what to do, the big button
// that starts it, and the toggle between sending a recording and sending
// what is said as text.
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
          color: selected ? p.ink : Colors.transparent,
          borderRadius: Radii.pillAll,
          child: InkWell(
            key: Key('chat.voiceMode.${value.name}'),
            borderRadius: Radii.pillAll,
            onTap: listening ? null : () => onMode(value),
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: Space.xs,
                vertical: Space.xs,
              ),
              child: Text(
                label,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                textAlign: TextAlign.center,
                style: theme.textTheme.labelLarge?.copyWith(
                  color: selected ? p.onInk : p.textSecondary,
                  fontWeight: selected ? FontWeight.w600 : FontWeight.w500,
                ),
              ),
            ),
          ),
        ),
      );
    }

    return Container(
      key: const Key('chat.voicePanel'),
      height: 260,
      padding: const EdgeInsets.fromLTRB(
        Space.page,
        Space.sm,
        Space.page,
        Space.md,
      ),
      decoration: BoxDecoration(
        color: p.surface,
        border: Border(top: BorderSide(color: p.border)),
      ),
      child: Column(
        children: [
          const Spacer(),
          Text(
            hint,
            key: const Key('chat.voiceHint'),
            textAlign: TextAlign.center,
            style: theme.textTheme.bodyLarge?.copyWith(color: p.textSecondary),
          ),
          const SizedBox(height: Space.md),
          Material(
            color: onAction == null ? p.surfaceMuted : p.brand,
            shape: const CircleBorder(),
            child: InkWell(
              key: const Key('chat.voiceAction'),
              customBorder: const CircleBorder(),
              onTap: onAction,
              child: SizedBox.square(
                dimension: 80,
                child: Center(
                  child: listening
                      ? Icon(Icons.stop_rounded, size: 38, color: p.onBrand)
                      : VoiceModeIcon(mode: mode, size: 36, color: p.onBrand),
                ),
              ),
            ),
          ),
          const Spacer(),
          ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 360),
            child: Container(
              padding: const EdgeInsets.all(3),
              decoration: BoxDecoration(
                color: p.surfaceMuted,
                borderRadius: Radii.pillAll,
              ),
              child: Row(
                children: [
                  option(VoiceMode.recording, l10n.chatVoiceModeRecording),
                  option(VoiceMode.dictation, l10n.chatVoiceModeText),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
