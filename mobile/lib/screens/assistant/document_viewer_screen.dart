import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_pdfview/flutter_pdfview.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/assistant_state.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/state_views.dart';

// The source of a citation, as the web's citation panel: the document as a
// PDF (DOCX/TXT converted by the backend), opened at the quoted page.
final _documentFileProvider = FutureProvider.autoDispose.family<String, int>((
  ref,
  documentId,
) async {
  final bytes = await ref.watch(chatServiceProvider).documentPdf(documentId);
  final dir = await getTemporaryDirectory();
  final file = File('${dir.path}/legalmate-document-$documentId.pdf');
  await file.writeAsBytes(bytes, flush: true);
  return file.path;
});

class DocumentViewerScreen extends ConsumerWidget {
  const DocumentViewerScreen({
    super.key,
    required this.documentId,
    this.page,
    this.title,
  });

  final int documentId;
  // 1-based.
  final int? page;
  final String? title;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final file = ref.watch(_documentFileProvider(documentId));
    return DetailScaffold(
      title: title ?? l10n.sourceDocument,
      body: file.when(
        data: (path) => PDFView(
          key: const Key('document.pdf'),
          filePath: path,
          defaultPage: page == null ? 0 : page! - 1,
          fitPolicy: FitPolicy.WIDTH,
        ),
        error: (error, _) => ErrorState(
          error: error,
          onRetry: () => ref.invalidate(_documentFileProvider(documentId)),
        ),
        loading: () => const LoadingView(),
      ),
    );
  }
}
