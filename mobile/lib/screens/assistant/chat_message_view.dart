import 'package:flutter/material.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../models/lawyer_query.dart';
import '../../router/app_router.dart';
import '../../state/assistant_extras.dart';
import '../../state/lawyer_state.dart';
import '../../utils/format.dart';
import '../../widgets/lawyer/lawyer_card.dart';

final _citationMarker = RegExp(r'\[\[(\d+)\]\]');

// The model marks a quoted source as "[[n]]": shown as a "[n]" link that
// opens the source.
String markdownWithCitationLinks(String content) => content.replaceAllMapped(
  _citationMarker,
  (match) => '[\\[${match[1]}\\]](cite:${match[1]})',
);

class ChatMessageView extends StatelessWidget {
  const ChatMessageView({super.key, required this.message});

  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    return message.isUser ? _UserBubble(message) : _Answer(message: message);
  }
}

class _UserBubble extends StatelessWidget {
  const _UserBubble(this.message);

  final ChatMessage message;

  @override
  Widget build(BuildContext context) {
    final scheme = Theme.of(context).colorScheme;
    return Align(
      alignment: Alignment.centerRight,
      child: Container(
        margin: const EdgeInsets.only(left: 48, top: 8, bottom: 8),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: scheme.primary,
          borderRadius: BorderRadius.circular(16),
        ),
        child: SelectableText(
          message.content,
          style: TextStyle(color: scheme.onPrimary),
        ),
      ),
    );
  }
}

class _Answer extends StatelessWidget {
  const _Answer({required this.message});

  final ChatMessage message;

  void _showCitation(BuildContext context, int index) {
    final citation = message.citations
        .where((c) => c.index == index)
        .firstOrNull;
    if (citation == null) return;
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      isScrollControlled: true,
      useSafeArea: true,
      builder: (_) => _CitationSheet(citation: citation),
    );
  }

  // A page of the site ("/wallet" in a usage-guide answer) opens in the app
  // when it has it, else on the web; other links in the browser.
  Future<void> _openLink(BuildContext context, String href) async {
    if (href.startsWith('cite:')) {
      final index = int.tryParse(href.substring(5));
      if (index != null) _showCitation(context, index);
      return;
    }
    if (href.startsWith('/')) {
      final path = Uri.parse(href).path;
      if (path == Routes.lawyers || path.startsWith('${Routes.lawyers}/')) {
        await context.push(path);
        return;
      }
      await launchUrl(
        Uri.parse('${Env.webBaseUrl}$href'),
        mode: LaunchMode.externalApplication,
      );
      return;
    }
    final uri = Uri.tryParse(href);
    if (uri != null) await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final isError = message.status == AnswerStatus.error;

    final Widget body;
    if (message.pending && message.content.isEmpty) {
      body = const _Typing();
    } else if (message.placeholder) {
      body = Row(
        children: [
          const SizedBox.square(
            dimension: 16,
            child: CircularProgressIndicator(strokeWidth: 2),
          ),
          const SizedBox(width: 8),
          Expanded(child: Text(message.content)),
        ],
      );
    } else if (isError) {
      body = Text(
        message.content.isEmpty ? l10n.answerError : message.content,
        style: TextStyle(color: theme.colorScheme.error),
      );
    } else {
      body = MarkdownBody(
        data: markdownWithCitationLinks(message.content),
        selectable: true,
        onTapLink: (_, href, _) {
          if (href != null) _openLink(context, href);
        },
        styleSheet: MarkdownStyleSheet.fromTheme(theme).copyWith(
          a: TextStyle(
            color: theme.colorScheme.primary,
            fontWeight: FontWeight.w600,
          ),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(
                Icons.auto_awesome,
                size: 16,
                color: theme.colorScheme.primary,
              ),
              const SizedBox(width: 6),
              Text('LegalMateVN', style: theme.textTheme.labelLarge),
            ],
          ),
          const SizedBox(height: 6),
          Container(
            key: Key('answer.${message.id}'),
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: isError
                  ? theme.colorScheme.errorContainer.withValues(alpha: 0.4)
                  : theme.colorScheme.surfaceContainerHighest.withValues(
                      alpha: 0.5,
                    ),
              borderRadius: BorderRadius.circular(14),
            ),
            child: body,
          ),
          if (message.citations.isNotEmpty && !message.pending) ...[
            const SizedBox(height: 8),
            Wrap(
              spacing: 6,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(l10n.sources, style: theme.textTheme.labelMedium),
                for (final citation in message.citations)
                  ActionChip(
                    visualDensity: VisualDensity.compact,
                    label: Text('[${citation.index}]'),
                    tooltip: citation.documentTitle,
                    onPressed: () => _showCitation(context, citation.index),
                  ),
              ],
            ),
          ],
          if (!message.pending) ...[
            if (message.status == AnswerStatus.noContext)
              _SuggestedLawyers(area: message.practiceArea),
            if (message.status == AnswerStatus.lawyerInfo &&
                message.bookingDraft != null)
              _BookingDraftCard(draft: message.bookingDraft!),
            if (message.status == AnswerStatus.lawyerInfo &&
                message.lawyers.isNotEmpty)
              _AnswerLawyers(slugs: message.lawyers),
          ],
        ],
      ),
    );
  }
}

class _Typing extends StatelessWidget {
  const _Typing();

  @override
  Widget build(BuildContext context) => Row(
    key: const Key('answer.typing'),
    children: [
      const SizedBox.square(
        dimension: 16,
        child: CircularProgressIndicator(strokeWidth: 2),
      ),
      const SizedBox(width: 8),
      Text(AppLocalizations.of(context).thinking),
    ],
  );
}

class _CitationSheet extends StatelessWidget {
  const _CitationSheet({required this.citation});

  final Citation citation;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final where = [
      citation.article,
      citation.clause,
      citation.point,
    ].whereType<String>().where((s) => s.isNotEmpty).join(', ');
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.6,
      maxChildSize: 0.95,
      builder: (context, scroll) => ListView(
        controller: scroll,
        padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
        children: [
          Text(
            '[${citation.index}] ${citation.documentTitle ?? ''}',
            style: theme.textTheme.titleMedium?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          if (where.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(where, style: theme.textTheme.labelLarge),
          ],
          const SizedBox(height: 12),
          SelectableText(citation.content),
        ],
      ),
    );
  }
}

// Under a "no_context" answer: lawyers who can take the question further.
class _SuggestedLawyers extends ConsumerWidget {
  const _SuggestedLawyers({required this.area});

  final String? area;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final result = ref.watch(suggestedLawyersProvider(area)).value;
    final areas = ref.watch(practiceAreasProvider).value ?? const [];
    if (result == null || result.lawyers.isEmpty) return const SizedBox();
    final areaName = areas
        .where((a) => a.slug == result.area)
        .firstOrNull
        ?.label(l10n.localeName);
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Column(
        key: const Key('answer.suggestions'),
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            areaName == null
                ? l10n.suggestTopTitle
                : l10n.suggestAreaTitle(areaName),
            style: theme.textTheme.titleSmall?.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          for (final lawyer in result.lawyers) ...[
            LawyerCard(lawyer: lawyer, compact: true),
            const SizedBox(height: 8),
          ],
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: () {
                ref
                    .read(lawyerSearchProvider.notifier)
                    .search(LawyerQuery(practiceArea: result.area));
                context.go(Routes.lawyers);
              },
              icon: const Icon(Icons.arrow_forward),
              label: Text(
                areaName == null
                    ? l10n.suggestSeeAll
                    : l10n.suggestSeeArea(areaName),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _AnswerLawyers extends ConsumerWidget {
  const _AnswerLawyers({required this.slugs});

  final List<String> slugs;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final lawyers =
        ref.watch(answerLawyersProvider(slugs.join(','))).value ?? const [];
    return Column(
      children: [
        for (final lawyer in lawyers)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: LawyerCard(lawyer: lawyer, compact: true),
          ),
      ],
    );
  }
}

// The booking the assistant filled in. Booking itself comes with the next
// layer of the app, so the card opens the lawyer's profile for now.
class _BookingDraftCard extends StatelessWidget {
  const _BookingDraftCard({required this.draft});

  final BookingDraft draft;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final when = draft.instant
        ? l10n.draftInstant
        : draft.startAt == null
        ? ''
        : formatDateTime(draft.startAt!);
    return Padding(
      padding: const EdgeInsets.only(top: 12),
      child: Card.outlined(
        key: const Key('answer.bookingDraft'),
        margin: EdgeInsets.zero,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.draftTitle,
                style: theme.textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 6),
              Text('${l10n.lawyerPrefix} ${draft.lawyerName}'),
              Text(
                [
                  draft.serviceName,
                  l10n.minutes(draft.durationMinutes),
                  formatVnd(draft.price, l10n.localeName),
                ].join(' · '),
                style: theme.textTheme.bodySmall,
              ),
              if (when.isNotEmpty) Text(when, style: theme.textTheme.bodySmall),
              const SizedBox(height: 10),
              FilledButton.tonal(
                onPressed: () =>
                    context.push(Routes.lawyerProfile(draft.lawyerSlug)),
                child: Text(l10n.draftOpenProfile),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
