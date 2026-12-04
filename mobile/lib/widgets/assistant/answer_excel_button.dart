import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../services/core/api_exception.dart';
import '../../services/file_opener.dart';
import '../../state/assistant_state.dart';
import '../../theme/tokens/colors.dart';
import '../ui/dialogs.dart';

// A markdown table's delimiter row: "|---|:---:|" (the outer pipes are
// optional, three dashes at least), as the web's hasMarkdownTable.
final _tableDelimiter = RegExp(
  r'^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$',
  multiLine: true,
);

bool hasMarkdownTable(String content) => _tableDelimiter.hasMatch(content);

// "Xuất Excel" under a saved answer with a table, as on the web: the
// backend makes one sheet per table (GET …/messages/:id/export/xlsx) and
// the phone's share sheet takes it from there (save to Files, open in
// Sheets or Excel, send). Always shown: the assistant tells people to
// press it when they ask for a spreadsheet.
class AnswerExcelButton extends ConsumerStatefulWidget {
  const AnswerExcelButton({super.key, required this.message});

  final ChatMessage message;

  @override
  ConsumerState<AnswerExcelButton> createState() => _AnswerExcelButtonState();
}

class _AnswerExcelButtonState extends ConsumerState<AnswerExcelButton> {
  bool _exporting = false;

  Future<void> _export() async {
    final l10n = AppLocalizations.of(context);
    final session = ref.read(assistantProvider).session;
    if (session == null) return;
    // Where the share sheet points from on an iPad: this button.
    final box = context.findRenderObject() as RenderBox?;
    final origin = box == null
        ? null
        : box.localToGlobal(Offset.zero) & box.size;
    setState(() => _exporting = true);
    try {
      final file = await ref
          .read(chatServiceProvider)
          .exportAnswerExcel(session.id, widget.message.id);
      await ref
          .read(fileOpenerProvider)
          .share(file.bytes, file.fileName, origin: origin);
    } on ApiException catch (error) {
      if (mounted) showToast(context, error.message ?? l10n.exportExcelError);
    } on Object {
      if (mounted) showToast(context, l10n.exportExcelError);
    } finally {
      if (mounted) setState(() => _exporting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: OutlinedButton.icon(
        key: Key('answer.excel.${widget.message.id}'),
        onPressed: _exporting ? null : _export,
        style: OutlinedButton.styleFrom(
          visualDensity: VisualDensity.compact,
          shape: const StadiumBorder(),
          side: BorderSide(color: p.border),
          foregroundColor: p.textPrimary,
        ),
        icon: _exporting
            ? const SizedBox.square(
                dimension: 14,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : const Icon(
                Icons.table_view_rounded,
                size: 16,
                color: Color(0xFF059669),
              ),
        label: Text(l10n.exportExcel),
      ),
    );
  }
}
