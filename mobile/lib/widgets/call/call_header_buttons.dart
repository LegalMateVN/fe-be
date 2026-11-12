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
class CallHeaderButtons extends StatelessWidget {
  const CallHeaderButtons({super.key, required this.room});

  final ChatRoom room;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    // A call is already running: its bar is below the title instead.
    if (room.activeCall != null) return const SizedBox.shrink();
    if (!room.canCall) {
      // The one case worth a word: this consultation could be called, the
      // deployment just has no Agora account.
      if (room.callBlockedReason != CallBlockedReason.callsUnavailable) {
        return const SizedBox.shrink();
      }
      return CircleIconButton(
        key: const Key('call.unavailable'),
        icon: Icons.phone_disabled_outlined,
        tooltip: l10n.callUnavailable,
        size: 40,
        onPressed: () => showToast(context, l10n.callUnavailable),
      );
    }
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        CircleIconButton(
          key: const Key('call.start'),
          icon: Icons.call_outlined,
          tooltip: l10n.callStart,
          size: 40,
          onPressed: () => context.push(Routes.call(room.conversationSlug)),
        ),
        const SizedBox(width: 8),
        CircleIconButton(
          key: const Key('call.startVideo'),
          icon: Icons.videocam_outlined,
          tooltip: l10n.callStartVideo,
          size: 40,
          onPressed: () =>
              context.push(Routes.call(room.conversationSlug, video: true)),
        ),
      ],
    );
  }
}
