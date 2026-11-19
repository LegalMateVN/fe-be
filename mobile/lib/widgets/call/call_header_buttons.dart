import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/call.dart';
import '../../models/conversation.dart';
import '../../router/routes.dart';
import '../ui/circle_icon_button.dart';
import '../ui/dialogs.dart';

// The two ways to start a call, where a chat app puts them: at the right
// of the room's title (the web's CallHeaderButtons). Voice and video are
// the same call; the second turns the camera on as it joins.
//
// Always there while no call is running: a room that cannot call right
// now (no call in the hired service, not its time yet, no Agora account)
// shows them dimmed, and a tap says why instead of hiding the feature.
class CallHeaderButtons extends StatelessWidget {
  const CallHeaderButtons({super.key, required this.room});

  final ChatRoom room;

  static String blockedText(AppLocalizations l10n, CallBlockedReason? reason) =>
      switch (reason) {
        CallBlockedReason.notACallService => l10n.callBlockedNotACallService,
        CallBlockedReason.callsUnavailable => l10n.callUnavailable,
        _ => l10n.callNotInProgress,
      };

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    // A call is already running: its bar is below the title instead.
    if (room.activeCall != null) return const SizedBox.shrink();
    final reason = room.canCall
        ? null
        : blockedText(l10n, room.callBlockedReason);
    void press({required bool video}) {
      if (reason != null) {
        showToast(context, reason);
        return;
      }
      context.push(Routes.call(room.conversationSlug, video: video));
    }

    return Opacity(
      opacity: room.canCall ? 1 : 0.45,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          CircleIconButton(
            key: const Key('call.start'),
            icon: Icons.call_outlined,
            tooltip: reason ?? l10n.callStart,
            size: 40,
            onPressed: () => press(video: false),
          ),
          const SizedBox(width: 8),
          CircleIconButton(
            key: const Key('call.startVideo'),
            icon: Icons.videocam_outlined,
            tooltip: reason ?? l10n.callStartVideo,
            size: 40,
            onPressed: () => press(video: true),
          ),
        ],
      ),
    );
  }
}
