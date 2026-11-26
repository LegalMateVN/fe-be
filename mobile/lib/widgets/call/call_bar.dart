import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../router/app_router.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/call_state.dart';
import '../../state/realtime_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../messenger/party_avatar.dart';
import '../ui/app_button.dart';
import 'call_clock.dart';

// What the room says while a call is on (the web's CallBar): who it is
// with, how long it has been going, and the way into the call screen.
// Refusing and hanging up need no microphone, so they stay here too.
class CallBar extends ConsumerStatefulWidget {
  const CallBar({super.key, required this.room});

  final ChatRoom room;

  @override
  ConsumerState<CallBar> createState() => _CallBarState();
}

class _CallBarState extends ConsumerState<CallBar> {
  bool _busy = false;

  Future<void> _hangUp() async {
    final slug = widget.room.activeConsultation?.slug;
    if (slug == null || _busy) return;
    setState(() => _busy = true);
    try {
      await ref.read(callServiceProvider).end(slug);
    } on ApiException {
      // Already over; the sync below shows what is true.
    }
    if (!mounted) return;
    setState(() => _busy = false);
    ref.read(realtimeProvider.notifier).requestSync();
  }

  // The room was opened from the call screen's chat button: the call is
  // right under it, so going back is going in.
  void _open() {
    final slug = widget.room.conversationSlug;
    if (GoRouter.of(context).hasPushed((path) => Routes.isCall(path, slug))) {
      context.pop();
    } else {
      context.push(Routes.call(slug));
    }
  }

  @override
  Widget build(BuildContext context) {
    final call = widget.room.activeCall;
    if (call == null) return const SizedBox.shrink();
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final name = partyName(l10n, widget.room.otherParty);
    return Material(
      key: const Key('call.bar'),
      color: p.successSoft,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(
          Space.page,
          Space.xs,
          Space.page,
          Space.xs,
        ),
        child: Row(
          children: [
            Icon(
              call.ringing ? Icons.phone_in_talk_rounded : Icons.call_rounded,
              color: p.success,
              size: 20,
            ),
            const SizedBox(width: Space.xs),
            Expanded(
              child: CallTicker(
                active: true,
                builder: (context, now) => Text(
                  callStatusText(
                    l10n,
                    call,
                    partyName: name,
                    joined: false,
                    now: now,
                  ),
                  key: const Key('call.barStatus'),
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelMedium,
                ),
              ),
            ),
            const SizedBox(width: Space.xs),
            AppButton(
              key: const Key('call.barOpen'),
              label: call.incoming ? l10n.callAnswer : l10n.callJoin,
              icon: call.incoming ? Icons.call_rounded : null,
              compact: true,
              expand: false,
              onPressed: _busy ? null : _open,
            ),
            const SizedBox(width: Space.xs),
            AppButton(
              key: const Key('call.barHangUp'),
              label: call.incoming ? l10n.callDecline : l10n.callHangUp,
              variant: AppButtonVariant.brand,
              compact: true,
              expand: false,
              loading: _busy,
              onPressed: _hangUp,
            ),
          ],
        ),
      ),
    );
  }
}
