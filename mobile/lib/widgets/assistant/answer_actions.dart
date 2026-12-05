import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../services/file_opener.dart';
import '../../state/assistant_state.dart';
import '../../state/thinking_level_state.dart';
import '../../theme/tokens/colors.dart';
import '../ui/dialogs.dart';
import 'feedback_reason_sheet.dart';

final _citationMarker = RegExp(r'\[\[\d+\]\]');

// A markdown table's delimiter row: "|---|:---:|" (the outer pipes are
// optional, three dashes at least), as the web's hasMarkdownTable.
final _tableDelimiter = RegExp(
  r'^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$',
  multiLine: true,
);

bool hasMarkdownTable(String content) => _tableDelimiter.hasMatch(content);

// What the "⋯" menu under an answer offers: the Word file viewed in the app
// or shared, and, for an answer with a table, the Excel file (one sheet per
// table) shared.
enum _Export { viewWord, shareWord, shareExcel }

// Copy, 👍/👎, ask again (last answer only) and the Word / Excel file of
// an answer, as the row under each answer on the web.
class AnswerActions extends ConsumerStatefulWidget {
  const AnswerActions({super.key, required this.message, required this.isLast});

  final ChatMessage message;
  final bool isLast;

  @override
  ConsumerState<AnswerActions> createState() => _AnswerActionsState();
}

class _AnswerActionsState extends ConsumerState<AnswerActions> {
  bool _copied = false;
  bool _exporting = false;

  // Without the "[[n]]" markers, which mean nothing outside the app.
  Future<void> _copy() async {
    final text = widget.message.content
        .replaceAll(_citationMarker, '')
        .replaceAll(RegExp(r'[ \t]{2,}'), ' ');
    await Clipboard.setData(ClipboardData(text: text));
    setState(() => _copied = true);
    Future.delayed(const Duration(milliseconds: 1500), () {
      if (mounted) setState(() => _copied = false);
    });
  }

  // "view" opens the Word file in the app as a PDF the backend made of it
  // (AnswerPdfScreen): handing the .docx to the phone failed on Android
  // phones with no app that opens Word files. "share" downloads the .docx
  // through the API and opens the share sheet (Save to Files, AirDrop,
  // mail...). The app used to open the web's link in Safari or the Office
  // viewer, which a phone cannot reach while the backend runs on localhost.
  Future<void> _export(_Export kind) async {
    final l10n = AppLocalizations.of(context);
    final session = ref.read(assistantProvider).session;
    if (session == null) return;
    final excel = kind == _Export.shareExcel;
    if (kind == _Export.viewWord) {
      context.push(
        Routes.answerPdf(session.id, widget.message.id, title: session.title),
      );
      return;
    }
    // Where the share sheet points from on an iPad: this row.
    final box = context.findRenderObject() as RenderBox?;
    final origin = box == null
        ? null
        : box.localToGlobal(Offset.zero) & box.size;
    setState(() => _exporting = true);
    try {
      final chat = ref.read(chatServiceProvider);
      final file = excel
          ? await chat.exportAnswerExcel(session.id, widget.message.id)
          : await chat.exportAnswer(session.id, widget.message.id);
      await ref
          .read(fileOpenerProvider)
          .share(file.bytes, file.fileName, origin: origin);
    } on ApiException catch (error) {
      if (mounted) {
        showToast(
          context,
          error.message ?? (excel ? l10n.exportExcelError : l10n.exportError),
        );
      }
    } on Object {
      if (mounted) {
        showToast(context, excel ? l10n.exportExcelError : l10n.exportError);
      }
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  // Pressing the active one again clears it. 👎 is saved at once, then a
  // sheet asks (optionally) why.
  Future<void> _rate(String rating) async {
    final l10n = AppLocalizations.of(context);
    final controller = ref.read(assistantProvider.notifier);
    final id = widget.message.id;
    if (widget.message.feedback?.rating == rating) {
      if (!await controller.rateAnswer(id, null) && mounted) {
        showToast(context, l10n.feedbackError);
      }
      return;
    }
    final saved = controller.rateAnswer(id, MessageFeedback(rating: rating));
    if (rating == FeedbackRating.down) {
      final withReason = await FeedbackReasonSheet.show(context);
      if (!await saved) {
        if (mounted) showToast(context, l10n.feedbackError);
        return;
      }
      if (withReason != null && !await controller.rateAnswer(id, withReason)) {
        if (mounted) showToast(context, l10n.feedbackError);
      }
    } else if (!await saved && mounted) {
      showToast(context, l10n.feedbackError);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final sending = ref.watch(assistantProvider.select((s) => s.sending));
    // Only saved answers have a Word file.
    final saved = !widget.message.id.startsWith('local-');
    final rating = widget.message.feedback?.rating;
    return Row(
      children: [
        _ActionIcon(
          key: Key('answer.copy.${widget.message.id}'),
          icon: _copied ? Icons.check_rounded : Icons.copy_rounded,
          tooltip: l10n.copy,
          onPressed: _copy,
          color: _copied ? p.success : null,
        ),
        if (saved && widget.message.status != AnswerStatus.error) ...[
          _ActionIcon(
            key: Key('answer.up.${widget.message.id}'),
            icon: rating == FeedbackRating.up
                ? Icons.thumb_up_rounded
                : Icons.thumb_up_outlined,
            tooltip: l10n.feedbackGood,
            onPressed: () => _rate(FeedbackRating.up),
            color: rating == FeedbackRating.up ? p.textPrimary : null,
          ),
          _ActionIcon(
            key: Key('answer.down.${widget.message.id}'),
            icon: rating == FeedbackRating.down
                ? Icons.thumb_down_rounded
                : Icons.thumb_down_outlined,
            tooltip: l10n.feedbackBad,
            onPressed: () => _rate(FeedbackRating.down),
            color: rating == FeedbackRating.down ? p.brand : null,
          ),
        ],
        if (widget.isLast)
          _ActionIcon(
            key: const Key('answer.retry'),
            icon: Icons.refresh_rounded,
            tooltip: l10n.retry,
            onPressed: sending
                ? null
                : () => ref
                      .read(assistantProvider.notifier)
                      .retryLast(
                        thinkingLevelId: ref
                            .read(thinkingLevelProvider)
                            .selectedId,
                      ),
          ),
        if (saved)
          _exporting
              ? const Padding(
                  padding: EdgeInsets.all(10),
                  child: SizedBox.square(
                    dimension: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  ),
                )
              : PopupMenuButton<_Export>(
                  key: Key('answer.more.${widget.message.id}'),
                  tooltip: l10n.moreOptions,
                  icon: Icon(
                    Icons.more_horiz_rounded,
                    size: 20,
                    color: p.textSecondary,
                  ),
                  onSelected: _export,
                  itemBuilder: (_) => [
                    PopupMenuItem(
                      key: const Key('answer.exportView'),
                      value: _Export.viewWord,
                      child: ListTile(
                        leading: const Icon(
                          Icons.description_outlined,
                          color: Color(0xFF2563EB),
                        ),
                        title: Text(l10n.exportView),
                      ),
                    ),
                    PopupMenuItem(
                      key: const Key('answer.exportDownload'),
                      value: _Export.shareWord,
                      child: ListTile(
                        leading: const Icon(
                          Icons.ios_share_rounded,
                          color: Color(0xFF2563EB),
                        ),
                        title: Text(l10n.exportDownload),
                      ),
                    ),
                    if (hasMarkdownTable(widget.message.content))
                      PopupMenuItem(
                        key: const Key('answer.exportExcel'),
                        value: _Export.shareExcel,
                        child: ListTile(
                          leading: const Icon(
                            Icons.table_view_rounded,
                            color: Color(0xFF059669),
                          ),
                          title: Text(l10n.exportExcel),
                        ),
                      ),
                  ],
                ),
      ],
    );
  }
}

class _ActionIcon extends StatelessWidget {
  const _ActionIcon({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onPressed,
    this.color,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback? onPressed;
  final Color? color;

  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: tooltip,
    visualDensity: VisualDensity.compact,
    onPressed: onPressed,
    icon: Icon(icon, size: 18, color: color ?? context.palette.textSecondary),
  );
}
