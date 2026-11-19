import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/assistant/assistant_conversation.dart';
import '../../widgets/assistant/chat_sessions_drawer.dart';
import '../../widgets/lawyer/assistant_avatar.dart';
import '../../widgets/ui/app_card.dart';
import '../../widgets/ui/circle_icon_button.dart';

// The lawyer's AI assistant (the web's /lawyer/assistant), full screen
// over the tabs in the style of Viettel's Tammi (staff-ai-assistant.md §8):
// back, the assistant's mark and name, past conversations (and a new one)
// on the right; questions about
// their own consultations, clients and earnings, and the law. The
// conversations are the same as on the web.
class LawyerAssistantScreen extends ConsumerWidget {
  const LawyerAssistantScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authControllerProvider);
    final name = auth is SignedIn ? auth.user.name : '';
    return AnnotatedRegion<SystemUiOverlayStyle>(
      value: Theme.of(context).brightness == Brightness.dark
          ? SystemUiOverlayStyle.light
          : SystemUiOverlayStyle.dark,
      child: Scaffold(
        endDrawer: const ChatSessionsDrawer(),
        body: SafeArea(
          bottom: false,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const _Header(),
              Expanded(
                child: AssistantConversation(
                  welcome: (onPick) => _Welcome(name: name, onPick: onPick),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header();

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.fromLTRB(
        Space.xs,
        Space.xs,
        Space.xs,
        Space.xs,
      ),
      decoration: BoxDecoration(
        border: Border(bottom: BorderSide(color: p.border)),
      ),
      child: Row(
        children: [
          CircleIconButton(
            key: const Key('lawyerAssistant.back'),
            icon: Icons.arrow_back_rounded,
            tooltip: MaterialLocalizations.of(context).backButtonTooltip,
            // Opened over the tabs; a deep link may have nothing under it.
            onPressed: () => context.canPop()
                ? context.pop()
                : context.go(Routes.lawyerHome),
          ),
          const SizedBox(width: Space.xs),
          const AssistantAvatar(),
          const SizedBox(width: Space.sm),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisSize: MainAxisSize.min,
              children: [
                Row(
                  children: [
                    Flexible(
                      child: Text(
                        l10n.lawyerAssistantName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.titleMedium,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Icon(Icons.verified_rounded, size: 16, color: p.info),
                  ],
                ),
                Text(
                  l10n.lawyerAssistantSubtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodySmall?.copyWith(
                    color: p.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          // A new conversation starts from the list, as in Tammi.
          Builder(
            builder: (context) => CircleIconButton(
              key: const Key('assistant.history'),
              icon: Icons.history_rounded,
              tooltip: l10n.chatHistory,
              onPressed: () => Scaffold.of(context).openEndDrawer(),
            ),
          ),
        ],
      ),
    );
  }
}

// A new conversation, as Tammi opens: the big mark, a greeting and the
// questions a lawyer asks most, one per kind of their data.
class _Welcome extends StatelessWidget {
  const _Welcome({required this.name, required this.onPick});

  final String name;
  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final questions = [
      l10n.lawyerAssistantQSchedule,
      l10n.lawyerAssistantQEarnings,
      l10n.lawyerAssistantQPending,
      l10n.lawyerAssistantQClients,
    ];
    return ListView(
      key: const Key('lawyerAssistant.welcome'),
      padding: const EdgeInsets.all(Space.xl),
      children: [
        const SizedBox(height: Space.lg),
        const Center(child: AssistantAvatar(size: 88)),
        const SizedBox(height: Space.lg),
        Text(
          l10n.lawyerAssistantGreeting(name),
          textAlign: TextAlign.center,
          style: theme.textTheme.headlineSmall,
        ),
        const SizedBox(height: Space.xs),
        Text(
          l10n.lawyerAssistantWelcome,
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium?.copyWith(color: p.textSecondary),
        ),
        const SizedBox(height: Space.xl),
        Text(l10n.tryAsking, style: theme.textTheme.titleSmall),
        const SizedBox(height: Space.xs),
        for (final (index, question) in questions.indexed)
          Padding(
            padding: const EdgeInsets.only(bottom: Space.xs),
            child: AppCard(
              key: Key('lawyerAssistant.suggestion.$index'),
              onTap: () => onPick(question),
              child: Row(
                children: [
                  Icon(Icons.auto_awesome_outlined, color: p.brand),
                  const SizedBox(width: Space.sm),
                  Expanded(child: Text(question)),
                ],
              ),
            ),
          ),
      ],
    );
  }
}
