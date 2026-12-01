import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../router/routes.dart';
import '../../state/auth_state.dart';
import '../../state/messaging_state.dart';
import '../../widgets/call/call_bar.dart';
import '../../widgets/call/call_header_buttons.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/messenger/conversation_details_sheet.dart';
import '../../widgets/messenger/conversation_title.dart';
import '../../widgets/messenger/message_composer.dart';
import '../../widgets/messenger/message_thread.dart';
import '../../widgets/messenger/room_closing.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/state_views.dart';

// One conversation, for both roles (mobile-app.md §8.2, step 6): the
// thread, the composer, the details sheet behind the info button, and the
// call buttons and bar (step 7).
class ConversationScreen extends ConsumerWidget {
  const ConversationScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(conversationProvider(slug));
    final room = state.room;
    if (room == null) {
      return DetailScaffold(
        title: l10n.tabMessages,
        body: state.loading
            ? const LoadingView()
            : ErrorState(
                error: state.loadError,
                fallback: l10n.chatLoadError,
                onRetry: ref.read(conversationProvider(slug).notifier).reload,
              ),
      );
    }
    final auth = ref.watch(authControllerProvider);
    final isLawyer = auth is SignedIn && auth.user.role == UserRole.lawyer;
    return DetailScaffold(
      title: l10n.tabMessages,
      titleWidget: ConversationTitle(room: room),
      actions: [
        CallHeaderButtons(room: room),
        CircleIconButton(
          key: const Key('chat.detailsButton'),
          icon: Icons.info_outline_rounded,
          tooltip: l10n.chatDetails,
          size: 40,
          onPressed: () => ConversationDetailsSheet.show(
            context,
            room: room,
            onOpenConsultation: (consultationSlug) => context.push(
              isLawyer
                  ? Routes.lawyerConsultation(consultationSlug)
                  : Routes.consultation(consultationSlug),
            ),
          ),
        ),
      ],
      body: Column(
        children: [
          CallBar(room: room),
          Expanded(child: MessageThread(slug: slug)),
          // The minutes after the end (§4, "Kết thúc"): counted down, and
          // the room refetched when it closes so the composer closes too.
          RoomClosingBanner(
            consultation: room.activeConsultation,
            onClosed: ref.read(conversationProvider(slug).notifier).reload,
          ),
          MessageComposer(slug: slug),
        ],
      ),
    );
  }
}
