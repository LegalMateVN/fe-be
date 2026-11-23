import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_pdfview/flutter_pdfview.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/file_opener.dart';
import '../../state/assistant_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/state_views.dart';

typedef _Answer = ({int sessionId, String messageId});

// The answer's Word export as a PDF the backend made of it, written to a
// temporary file for the PDF view (the same view as a citation's source).
// No automatic retry: each try is a LibreOffice conversion on the server,
// a failed one rarely passes a moment later, and the screen has its own
// retry button next to the Word file fallback.
final _answerPdfProvider = FutureProvider.autoDispose.family<String, _Answer>((
  ref,
  answer,
) async {
  final bytes = await ref
      .watch(chatServiceProvider)
      .exportAnswerPdf(answer.sessionId, answer.messageId);
  final dir = await getTemporaryDirectory();
  final file = File('${dir.path}/legalmate-answer-${answer.messageId}.pdf');
  await file.writeAsBytes(bytes, flush: true);
  return file.path;
}, retry: (_, _) => null);

// "View as Word" under an AI answer: the Word file shown in the app as a
// PDF, rather than handed to the phone — many Android phones have no app
// that opens .docx. When the PDF can't be made, the Word file itself can
// still be saved or shared from here.
class AnswerPdfScreen extends ConsumerStatefulWidget {
  const AnswerPdfScreen({
    super.key,
    required this.sessionId,
    required this.messageId,
    this.title,
  });

  final int sessionId;
  final String messageId;
  final String? title;

  @override
  ConsumerState<AnswerPdfScreen> createState() => _AnswerPdfScreenState();
}

class _AnswerPdfScreenState extends ConsumerState<AnswerPdfScreen> {
  bool _sharing = false;

  _Answer get _answer =>
      (sessionId: widget.sessionId, messageId: widget.messageId);

  Future<void> _shareWord() async {
    final l10n = AppLocalizations.of(context);
    setState(() => _sharing = true);
    try {
      final file = await ref
          .read(chatServiceProvider)
          .exportAnswer(widget.sessionId, widget.messageId);
      await ref.read(fileOpenerProvider).share(file.bytes, file.fileName);
    } on Object catch (error) {
      if (mounted) {
        showToast(
          context,
          errorMessage(l10n, error, fallback: l10n.exportError),
        );
      }
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final file = ref.watch(_answerPdfProvider(_answer));
    return DetailScaffold(
      title: widget.title ?? l10n.exportView,
      body: file.when(
        data: (path) => PDFView(
          key: const Key('answer.pdf'),
          filePath: path,
          fitPolicy: FitPolicy.WIDTH,
        ),
        error: (error, _) => EmptyState(
          key: const Key('answer.pdfFailed'),
          icon: Icons.cloud_off_outlined,
          title: errorMessage(l10n, error),
          message: l10n.answerPdfFallback,
          action: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              AppButton(
                key: const Key('answer.pdfShareWord'),
                label: l10n.exportDownload,
                icon: Icons.ios_share_rounded,
                expand: false,
                loading: _sharing,
                onPressed: _sharing ? null : _shareWord,
              ),
              const SizedBox(height: Space.sm),
              AppButton(
                label: l10n.retry,
                icon: Icons.refresh_rounded,
                variant: AppButtonVariant.outline,
                expand: false,
                compact: true,
                onPressed: () => ref.invalidate(_answerPdfProvider(_answer)),
              ),
            ],
          ),
        ),
        loading: () => const LoadingView(),
      ),
    );
  }
}
