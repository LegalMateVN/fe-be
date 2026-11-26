import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/call.dart';
import '../../theme/tokens/colors.dart';
import 'call_clock.dart';

// What the call is doing (calling, connecting, in a call with its clock)
// and, once it is answered, how long the consultation has left: a call
// eats into the consultation's own time. The time left turns amber in its
// last minutes; past the end it counts down to the room closing, when the
// call ends (§4, "Kết thúc").
class CallStatusText extends StatelessWidget {
  const CallStatusText({
    super.key,
    required this.call,
    required this.partyName,
    required this.joined,
    required this.endAt,
    this.closesAt,
    this.center = false,
  });

  final ActiveCall? call;
  final String partyName;
  final bool joined;
  // When the consultation ends; null outside one.
  final DateTime? endAt;
  // When the room closes, and the call with it: the end plus a few
  // minutes.
  final DateTime? closesAt;
  final bool center;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final style = Theme.of(context).textTheme.bodyMedium;
    final align = center ? TextAlign.center : TextAlign.start;
    final endAt = this.endAt;
    final closesAt = this.closesAt;
    final answered = call?.answeredAt != null;
    return CallTicker(
      active: call != null,
      builder: (context, now) {
        final left = endAt?.difference(now);
        return Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: center
              ? CrossAxisAlignment.center
              : CrossAxisAlignment.start,
          children: [
            Text(
              callStatusText(
                l10n,
                call,
                partyName: partyName,
                joined: joined,
                now: now,
              ),
              key: const Key('call.status'),
              textAlign: align,
              style: style?.copyWith(color: Colors.white70),
            ),
            if (answered &&
                endAt != null &&
                closesAt != null &&
                !now.isBefore(endAt) &&
                now.isBefore(closesAt))
              Text(
                l10n.callRoomClosingIn(callTimeLeft(closesAt, now)),
                key: const Key('call.roomClosing'),
                textAlign: align,
                style: style?.copyWith(color: CallColors.warning),
              )
            else if (answered && endAt != null && left != null)
              Text(
                l10n.callTimeLeft(callTimeLeft(endAt, now)),
                key: const Key('call.timeLeft'),
                textAlign: align,
                style: style?.copyWith(
                  color: left <= callTimeRunningOut
                      ? CallColors.warning
                      : Colors.white70,
                ),
              ),
          ],
        );
      },
    );
  }
}
