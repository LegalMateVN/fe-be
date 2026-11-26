import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'call_status_text.dart';

// The top of the call screen, where phone video calls keep it: the way to
// shrink the call into a window over the app, who and how long, and on the
// right the way to the chat (with a dot when something new came in) and
// the front / back camera switch.
//
// On a video call it lies over the picture on a dark fade; on a voice
// call the name is already in the middle of the screen, so only the
// buttons are shown.
class CallTopBar extends StatelessWidget {
  const CallTopBar({
    super.key,
    required this.status,
    required this.showTitle,
    required this.partyName,
    required this.unread,
    required this.onChat,
    required this.onMinimize,
    this.onSwitchCamera,
  });

  final CallStatusText status;
  final bool showTitle;
  final String partyName;
  final int unread;
  final VoidCallback? onChat;
  final VoidCallback onMinimize;
  // Null while our camera is off.
  final VoidCallback? onSwitchCamera;

  // Without the status bar above it. The small video window stays below.
  static const height = 72.0;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        gradient: showTitle
            ? const LinearGradient(
                begin: Alignment.topCenter,
                end: Alignment.bottomCenter,
                colors: [CallColors.scrim, CallColors.scrimClear],
              )
            : null,
      ),
      child: SafeArea(
        bottom: false,
        child: SizedBox(
          height: height,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: Space.page),
            child: Row(
              children: [
                _TopButton(
                  key: const Key('call.minimize'),
                  icon: Icons.keyboard_arrow_down_rounded,
                  tooltip: l10n.callMinimize,
                  onPressed: onMinimize,
                ),
                const SizedBox(width: Space.sm),
                Expanded(
                  child: showTitle
                      ? Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              partyName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.titleMedium?.copyWith(
                                color: Colors.white,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            status,
                          ],
                        )
                      : const SizedBox.shrink(),
                ),
                _TopButton(
                  key: const Key('call.chat'),
                  icon: Icons.chat_bubble_outline_rounded,
                  tooltip: l10n.callChat,
                  dot: unread > 0,
                  onPressed: onChat,
                ),
                if (onSwitchCamera != null) ...[
                  const SizedBox(width: Space.xs),
                  _TopButton(
                    key: const Key('call.flip'),
                    icon: Icons.cameraswitch_rounded,
                    tooltip: l10n.callSwitchCamera,
                    onPressed: onSwitchCamera,
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _TopButton extends StatelessWidget {
  const _TopButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.dot = false,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final bool dot;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Material(
          color: Colors.white24,
          shape: const CircleBorder(),
          clipBehavior: Clip.antiAlias,
          child: IconButton(
            tooltip: tooltip,
            onPressed: onPressed,
            icon: Icon(icon, color: Colors.white, size: 22),
          ),
        ),
        if (dot)
          Positioned(
            key: const Key('call.chatUnread'),
            right: 2,
            top: 2,
            child: Container(
              width: 10,
              height: 10,
              decoration: BoxDecoration(
                color: p.brand,
                shape: BoxShape.circle,
                border: Border.all(color: Colors.white, width: 1.5),
              ),
            ),
          ),
      ],
    );
  }
}
