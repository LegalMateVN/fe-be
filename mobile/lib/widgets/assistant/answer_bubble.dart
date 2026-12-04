import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../router/lawyer_links.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'answer_actions.dart';
import 'answer_excel_button.dart';
import 'answer_extras.dart';
import 'citation_sheet.dart';

final _citationMarker = RegExp(r'\[\[(\d+)\]\]');

// A table column as wide as its widest cell, but no wider than _maxWidth:
// a long service name wraps instead of pushing the numbers off the card.
// Still an IntrinsicColumnWidth, which is what makes the markdown table
// scroll sideways when the columns don't fit.
class _CappedColumnWidth extends IntrinsicColumnWidth {
  const _CappedColumnWidth();

  static const _maxWidth = 180.0;

  @override
  double maxIntrinsicWidth(Iterable<RenderBox> cells, double containerWidth) =>
      math.min(super.maxIntrinsicWidth(cells, containerWidth), _maxWidth);

  @override
  double minIntrinsicWidth(Iterable<RenderBox> cells, double containerWidth) =>
      math.min(super.minIntrinsicWidth(cells, containerWidth), _maxWidth);
}

// The model marks a quoted source as "[[n]]": shown as a "[n]" link that
// opens the source.
String markdownWithCitationLinks(String content) => content.replaceAllMapped(
  _citationMarker,
  (match) => '[\\[${match[1]}\\]](cite:${match[1]})',
);

// The assistant's answer: markdown in a white card, the sources under it,
// then lawyer suggestions, lawyer cards or the pre-filled booking.
class AnswerBubble extends StatelessWidget {
  const AnswerBubble({super.key, required this.message, this.isLast = false});

  final ChatMessage message;
  // The last answer can be asked again.
  final bool isLast;

  void _showCitation(BuildContext context, int index) {
    final citation = message.citations
        .where((c) => c.index == index)
        .firstOrNull;
    if (citation != null) CitationSheet.show(context, citation);
  }

  // A page of the site ("/wallet" in a usage-guide answer, "/lawyer/withdraw"
  // in one for a lawyer) opens in the app when it has it, else on the web;
  // other links in the browser.
  Future<void> _openLink(BuildContext context, String href) async {
    if (href.startsWith('cite:')) {
      final index = int.tryParse(href.substring(5));
      if (index != null) _showCitation(context, index);
      return;
    }
    if (href.startsWith('/')) {
      final lawyerRoute = lawyerAppRouteFor(href);
      if (lawyerRoute != null) {
        lawyerRoute.open(context);
        return;
      }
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
    final p = context.palette;
    final theme = Theme.of(context);
    final isError = message.status == AnswerStatus.error;
    // Nothing to show (an answer stopped before its first word).
    if (!message.pending && !isError && message.content.trim().isEmpty) {
      return const SizedBox.shrink();
    }

    // While the answer streams, a progress line sits outside the card: on
    // its own before the first word ("thinking", or the backend's status
    // such as searching the web), then under the growing card.
    final hasText = !message.placeholder && message.content.trim().isNotEmpty;
    final Widget? progress = !message.pending
        ? null
        : !hasText
        ? _Progress(
            key: const Key('answer.typing'),
            text: message.placeholder ? message.content : l10n.thinking,
          )
        : _Progress(key: const Key('answer.answering'), text: l10n.answering);

    final Widget? body;
    if (!hasText && message.pending) {
      body = null;
    } else if (isError) {
      body = Text(
        message.content.isEmpty ? l10n.answerError : message.content,
        style: theme.textTheme.bodyMedium?.copyWith(color: p.brand),
      );
    } else {
      body = MarkdownBody(
        data: markdownWithCitationLinks(message.content),
        selectable: true,
        onTapLink: (_, href, _) {
          if (href != null) _openLink(context, href);
        },
        styleSheet: MarkdownStyleSheet.fromTheme(theme).copyWith(
          p: theme.textTheme.bodyMedium,
          a: TextStyle(color: p.brand, fontWeight: FontWeight.w600),
          // Columns as wide as their content up to a cap, the table
          // scrolling sideways when it doesn't fit: the default shares the
          // card's width out evenly, and a 7-column table wrapped one letter
          // per line.
          tableColumnWidth: const _CappedColumnWidth(),
          tableCellsPadding: const EdgeInsets.symmetric(
            horizontal: Space.sm,
            vertical: Space.xs,
          ),
          tableHead: theme.textTheme.bodyMedium?.copyWith(
            fontWeight: FontWeight.w600,
          ),
          tableBody: theme.textTheme.bodyMedium,
          tableBorder: TableBorder.all(color: p.border),
        ),
      );
    }

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: Space.xs),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              CircleAvatar(
                radius: 13,
                backgroundColor: p.brandSoft,
                child: Icon(Icons.auto_awesome, size: 15, color: p.brand),
              ),
              const SizedBox(width: Space.xs),
              Text('LegalMateVN', style: theme.textTheme.labelMedium),
            ],
          ),
          const SizedBox(height: 6),
          if (body != null)
            Container(
              key: Key('answer.${message.id}'),
              width: double.infinity,
              padding: const EdgeInsets.all(Space.md),
              decoration: BoxDecoration(
                color: isError ? p.brandSoft : p.surface,
                borderRadius: const BorderRadius.only(
                  topLeft: Radius.circular(Radii.xs),
                  topRight: Radius.circular(Radii.lg),
                  bottomLeft: Radius.circular(Radii.lg),
                  bottomRight: Radius.circular(Radii.lg),
                ),
                border: Border.all(color: p.border),
              ),
              child: body,
            ),
          if (progress != null)
            Padding(
              padding: EdgeInsets.only(
                left: Space.xs,
                top: body == null ? 2 : Space.xs,
              ),
              child: progress,
            ),
          if (message.citations.isNotEmpty && !message.pending)
            Padding(
              padding: const EdgeInsets.only(top: Space.xs),
              child: Wrap(
                spacing: 6,
                runSpacing: 6,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  // In the answer's language, not the app's (the web's
                  // localeForAnswerLanguage).
                  Text(
                    message.language?.toLowerCase().startsWith('vietnamese') ??
                            l10n.localeName == 'vi'
                        ? 'Nguồn'
                        : 'Sources',
                    style: theme.textTheme.labelSmall,
                  ),
                  for (final citation in message.citations)
                    ActionChip(
                      key: Key('citation.${citation.index}'),
                      visualDensity: VisualDensity.compact,
                      shape: const StadiumBorder(),
                      side: BorderSide(color: p.border),
                      backgroundColor: p.surface,
                      label: Text('[${citation.index}]'),
                      tooltip: citation.documentTitle,
                      onPressed: () => _showCitation(context, citation.index),
                    ),
                ],
              ),
            ),
          // Right under the answer, as on the web: what follows from it
          // (lawyers, the booking, "see details"), then its actions.
          if (!message.pending) AnswerExtras(message: message),
          if (!message.pending &&
              !message.id.startsWith('local-') &&
              hasMarkdownTable(message.content))
            AnswerExcelButton(message: message),
          if (!message.pending && message.content.trim().isNotEmpty)
            AnswerActions(message: message, isLast: isLast),
        ],
      ),
    );
  }
}

class _Progress extends StatelessWidget {
  const _Progress({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Row(
      children: [
        const SizedBox.square(
          dimension: 14,
          child: CircularProgressIndicator(strokeWidth: 2),
        ),
        const SizedBox(width: Space.xs),
        Expanded(
          // Each new status (the AI's thought headings while it thinks)
          // fades in over the previous one.
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 250),
            layoutBuilder: (current, previous) => Stack(
              alignment: Alignment.centerLeft,
              children: [...previous, ?current],
            ),
            child: Text(
              text,
              key: ValueKey(text),
              style: theme.textTheme.bodySmall?.copyWith(
                color: context.palette.textSecondary,
              ),
            ),
          ),
        ),
      ],
    );
  }
}
