import 'dart:async';

import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../call/call_clock.dart';

// The longest a Timer is worth setting: anything further is re-armed when
// it fires.
const _maxWait = Duration(days: 1);
// The server decides with its own clock: asking a moment after the closing
// time, then again every few seconds while the room still says open,
// covers a clock that runs a little ahead.
const _closeSlack = Duration(seconds: 1);
const _retry = Duration(seconds: 5);

// How long until the room closes, while it is past the end time and not
// closed yet (phase2-data-model.md §4, "Kết thúc"); null otherwise.
Duration? roomClosingLeft(RoomConsultation? consultation, DateTime now) {
  final closesAt = consultation?.closesAt;
  if (consultation == null || closesAt == null) return null;
  if (now.isBefore(consultation.endAt)) return null;
  if (!now.isBefore(closesAt)) return null;
  return closesAt.difference(now);
}

// Watches the room of a consultation close, a few minutes after its end:
// rebuilds once a second while counting down, and calls `onClosed` at the
// closing time so the room refetches and the composer or the call closes
// on time rather than at the next poll. The web's useRoomClosing.
class RoomClosingWatch extends StatefulWidget {
  const RoomClosingWatch({
    super.key,
    required this.consultation,
    required this.onClosed,
    required this.builder,
  });

  final RoomConsultation? consultation;
  final VoidCallback onClosed;
  final Widget Function(BuildContext context, Duration? left) builder;

  @override
  State<RoomClosingWatch> createState() => _RoomClosingWatchState();
}

class _RoomClosingWatchState extends State<RoomClosingWatch> {
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _tick();
  }

  @override
  void didUpdateWidget(RoomClosingWatch oldWidget) {
    super.didUpdateWidget(oldWidget);
    final was = oldWidget.consultation;
    final now = widget.consultation;
    if (was?.endAt != now?.endAt || was?.closesAt != now?.closesAt) _tick();
  }

  void _tick() {
    _timer?.cancel();
    _timer = null;
    final consultation = widget.consultation;
    final closesAt = consultation?.closesAt;
    if (consultation == null || closesAt == null) return;
    final now = DateTime.now();
    if (!now.isBefore(closesAt.add(_closeSlack))) {
      // Not from inside a build: the refetch changes the room's state.
      Timer.run(() {
        if (mounted) widget.onClosed();
      });
      _timer = Timer(_retry, _rebuildAndTick);
      return;
    }
    // Once a second while counting down; otherwise straight to the end.
    var wait = now.isBefore(consultation.endAt)
        ? consultation.endAt.difference(now)
        : const Duration(seconds: 1);
    if (wait > _maxWait) wait = _maxWait;
    _timer = Timer(wait, _rebuildAndTick);
  }

  void _rebuildAndTick() {
    if (!mounted) return;
    setState(() {});
    _tick();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.builder(
    context,
    roomClosingLeft(widget.consultation, DateTime.now()),
  );
}

// The line above the composer in the minutes after the end: the room
// closes in m:ss, and then nobody can write or call.
class RoomClosingBanner extends StatelessWidget {
  const RoomClosingBanner({
    super.key,
    required this.consultation,
    required this.onClosed,
  });

  final RoomConsultation? consultation;
  final VoidCallback onClosed;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return RoomClosingWatch(
      consultation: consultation,
      onClosed: onClosed,
      builder: (context, left) {
        final closesAt = consultation?.closesAt;
        if (left == null || closesAt == null) return const SizedBox.shrink();
        return Container(
          key: const Key('chat.roomClosing'),
          width: double.infinity,
          padding: const EdgeInsets.symmetric(
            horizontal: Space.page,
            vertical: Space.sm,
          ),
          color: p.warningSoft,
          child: Text(
            l10n.chatRoomClosingIn(callTimeLeft(closesAt, DateTime.now())),
            style: Theme.of(context).textTheme.bodySmall
                ?.copyWith(color: p.warning),
          ),
        );
      },
    );
  }
}
