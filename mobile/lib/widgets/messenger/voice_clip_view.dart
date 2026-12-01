import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../services/voice_clip_service.dart';
import '../../state/composer_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/waveform.dart';
import 'waveform_bars.dart';

// m:ss, for a clip's length and the recording timer.
String formatClipDuration(Duration duration) {
  final seconds = duration.inMilliseconds < 0
      ? 0
      : (duration.inMilliseconds / 1000).round();
  return '${seconds ~/ 60}:${(seconds % 60).toString().padLeft(2, '0')}';
}

// A voice message (the web's VoiceClip): play/pause, its waveform filling
// in as it plays, and its length from the message itself — a web-recorded
// WebM carries none.
class VoiceClipView extends ConsumerStatefulWidget {
  const VoiceClipView({super.key, required this.file, required this.mine});

  final MessageAttachment file;
  final bool mine;

  @override
  ConsumerState<VoiceClipView> createState() => _VoiceClipViewState();
}

class _VoiceClipViewState extends ConsumerState<VoiceClipView> {
  ClipPlayer? _player;
  final _subscriptions = <StreamSubscription<Object?>>[];
  bool _playing = false;
  Duration _position = Duration.zero;

  Duration get _total => Duration(milliseconds: widget.file.durationMs ?? 0);

  // Made on the first tap, so a thread of clips holds no players.
  ClipPlayer _ensurePlayer() {
    final existing = _player;
    if (existing != null) return existing;
    final player = ref.read(clipPlayerFactoryProvider)();
    _subscriptions
      ..add(
        player.playing.listen((playing) {
          if (mounted) setState(() => _playing = playing);
        }),
      )
      ..add(
        player.completed.listen((_) {
          if (!mounted) return;
          setState(() {
            _playing = false;
            _position = Duration.zero;
          });
        }),
      )
      ..add(
        player.position.listen((position) {
          if (mounted) setState(() => _position = position);
        }),
      );
    return _player = player;
  }

  @override
  void dispose() {
    for (final subscription in _subscriptions) {
      subscription.cancel();
    }
    _player?.dispose();
    super.dispose();
  }

  Future<void> _toggle() async {
    final player = _ensurePlayer();
    if (_playing) {
      await player.pause();
    } else {
      await player.play(Env.reachable(widget.file.url));
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final foreground = widget.mine ? p.onBrand : p.textPrimary;
    final total = _total.inMilliseconds;
    final progress = total == 0
        ? 0.0
        : (_position.inMilliseconds / total).clamp(0.0, 1.0);
    return Container(
      key: const Key('message.voice'),
      width: 240,
      padding: const EdgeInsets.symmetric(
        horizontal: Space.xs,
        vertical: Space.xxs,
      ),
      decoration: BoxDecoration(
        color: widget.mine ? p.brand : p.surfaceMuted,
        borderRadius: BorderRadius.circular(Radii.lg),
      ),
      child: Row(
        children: [
          IconButton(
            key: const Key('message.voicePlay'),
            tooltip: _playing ? l10n.chatVoicePause : l10n.chatVoicePlay,
            onPressed: _toggle,
            icon: Icon(
              _playing ? Icons.pause_rounded : Icons.play_arrow_rounded,
              color: foreground,
            ),
          ),
          Expanded(
            child: WaveformBars(
              key: const Key('message.voiceWaveform'),
              levels:
                  widget.file.waveform ??
                  placeholderWaveform(
                    Object.hash(widget.file.size, widget.file.durationMs),
                  ),
              color: foreground,
              progress: progress,
            ),
          ),
          const SizedBox(width: Space.xs),
          Text(
            formatClipDuration(
              _playing || _position > Duration.zero ? _position : _total,
            ),
            key: const Key('message.voiceDuration'),
            style: Theme.of(context).textTheme.labelMedium
                ?.copyWith(color: foreground),
          ),
          const SizedBox(width: Space.xs),
        ],
      ),
    );
  }
}
