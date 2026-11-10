import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/chat_service.dart';
import '../../state/assistant_extras.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';

// A new conversation: greeting, and questions from the AI's corpus to
// start with (nothing when no document is ingested yet).
class AssistantWelcome extends ConsumerWidget {
  const AssistantWelcome({super.key, required this.name, required this.onPick});

  final String name;
  final ValueChanged<String> onPick;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final topics = ref.watch(legalTopicsProvider).value ?? const [];
    return ListView(
      padding: const EdgeInsets.all(Space.xl),
      children: [
        const SizedBox(height: Space.lg),
        Center(
          child: Container(
            width: 88,
            height: 88,
            decoration: BoxDecoration(
              gradient: LinearGradient(colors: [p.brand, p.brandDark]),
              shape: BoxShape.circle,
            ),
            child: const Icon(
              Icons.auto_awesome,
              color: Colors.white,
              size: 40,
            ),
          ),
        ),
        const SizedBox(height: Space.lg),
        Text(
          l10n.assistantGreeting(name),
          textAlign: TextAlign.center,
          style: theme.textTheme.headlineSmall,
        ),
        const SizedBox(height: Space.xs),
        Text(
          l10n.assistantWelcome,
          textAlign: TextAlign.center,
          style: theme.textTheme.bodyMedium?.copyWith(color: p.textSecondary),
        ),
        if (topics.isNotEmpty) ...[
          const SizedBox(height: Space.xl),
          Text(l10n.tryAsking, style: theme.textTheme.titleSmall),
          const SizedBox(height: Space.xs),
          for (final topic in topics)
            Padding(
              padding: const EdgeInsets.only(bottom: Space.xs),
              child: AppCard(
                onTap: () => onPick(_question(l10n, topic)),
                child: Row(
                  children: [
                    Icon(Icons.lightbulb_outline_rounded, color: p.brand),
                    const SizedBox(width: Space.sm),
                    Expanded(child: Text(_question(l10n, topic))),
                  ],
                ),
              ),
            ),
        ],
      ],
    );
  }

  static String _question(AppLocalizations l10n, LegalTopic topic) {
    final title = topic.articleTitle;
    if (topic.isOffence) return l10n.suggestionCrimeQuestion(title);
    // Mid-sentence in Vietnamese, so the title loses its capital.
    final midSentence = l10n.localeName == 'vi' && title.isNotEmpty
        ? title[0].toLowerCase() + title.substring(1)
        : title;
    return l10n.suggestionQuestion(midSentence);
  }
}
