import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_pdfview/flutter_pdfview.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:path_provider/path_provider.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/file_opener.dart';
import '../../state/invoice_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/state_views.dart';

// The invoice's PDF written to a temporary file for the PDF view (the same
// view as an AI answer's and a citation's source).
final _invoiceFileProvider = FutureProvider.autoDispose.family<String, String>((
  ref,
  lookupCode,
) async {
  final bytes = await ref.watch(invoicePdfProvider(lookupCode).future);
  final dir = await getTemporaryDirectory();
  final file = File('${dir.path}/legalmate-invoice-$lookupCode.pdf');
  await file.writeAsBytes(bytes, flush: true);
  return file.path;
});

// A VAT invoice, from the consultation page: shown in the app (the web
// opens it in a new tab), with the share sheet to save it to Files or
// Drive, or send it on — the web's "Tải PDF".
class InvoicePdfScreen extends ConsumerStatefulWidget {
  const InvoicePdfScreen({super.key, required this.lookupCode, this.title});

  final String lookupCode;
  final String? title;

  @override
  ConsumerState<InvoicePdfScreen> createState() => _InvoicePdfScreenState();
}

class _InvoicePdfScreenState extends ConsumerState<InvoicePdfScreen> {
  bool _sharing = false;

  Future<void> _share(Rect? origin) async {
    final l10n = AppLocalizations.of(context);
    setState(() => _sharing = true);
    try {
      final bytes = await ref.read(
        invoicePdfProvider(widget.lookupCode).future,
      );
      await ref
          .read(fileOpenerProvider)
          .share(bytes, 'hoa-don-${widget.lookupCode}.pdf', origin: origin);
    } on Object catch (error) {
      if (mounted) {
        showToast(
          context,
          errorMessage(l10n, error, fallback: l10n.invoiceLoadError),
        );
      }
    } finally {
      if (mounted) setState(() => _sharing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final file = ref.watch(_invoiceFileProvider(widget.lookupCode));
    return DetailScaffold(
      title: widget.title ?? l10n.invoiceSectionTitle,
      actions: [
        if (file.hasValue)
          Builder(
            builder: (buttonContext) => IconButton(
              key: const Key('invoice.share'),
              tooltip: l10n.invoiceDownload,
              icon: _sharing
                  ? const SizedBox.square(
                      dimension: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.ios_share_rounded),
              onPressed: _sharing
                  ? null
                  : () {
                      final box =
                          buttonContext.findRenderObject() as RenderBox?;
                      _share(
                        box == null
                            ? null
                            : box.localToGlobal(Offset.zero) & box.size,
                      );
                    },
            ),
          ),
      ],
      body: file.when(
        data: (path) => PDFView(
          key: const Key('invoice.pdf'),
          filePath: path,
          fitPolicy: FitPolicy.WIDTH,
        ),
        error: (error, _) => EmptyState(
          key: const Key('invoice.pdfFailed'),
          icon: Icons.cloud_off_outlined,
          title: errorMessage(l10n, error, fallback: l10n.invoiceLoadError),
          action: Padding(
            padding: const EdgeInsets.only(top: Space.sm),
            child: AppButton(
              label: l10n.retry,
              icon: Icons.refresh_rounded,
              variant: AppButtonVariant.outline,
              expand: false,
              compact: true,
              onPressed: () {
                ref.invalidate(invoicePdfProvider(widget.lookupCode));
                ref.invalidate(_invoiceFileProvider(widget.lookupCode));
              },
            ),
          ),
        ),
        loading: () => const LoadingView(),
      ),
    );
  }
}
