import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/invoice.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/status_pill.dart';
import '../ui/titled_card.dart';

// The consultation's VAT invoices, as the web's InvoiceSection: issued when
// it completed, then cancelled or replaced if a dispute refunded the client
// — the way a shopping app shows an order's invoice in the order's details.
// A tap opens the PDF in the app, where it can also be saved or shared.
class InvoicesSection extends StatelessWidget {
  const InvoicesSection({super.key, required this.invoices});

  final List<ConsultationInvoice> invoices;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return TitledCard(
      key: const Key('consultation.invoices'),
      title: l10n.invoiceSectionTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l10n.invoiceSectionHint, style: theme.textTheme.bodySmall),
          const SizedBox(height: Space.sm),
          for (final (index, invoice) in invoices.indexed) ...[
            if (index > 0) Divider(height: 1, color: p.border),
            _InvoiceTile(invoice: invoice),
          ],
        ],
      ),
    );
  }
}

class _InvoiceTile extends StatelessWidget {
  const _InvoiceTile({required this.invoice});

  final ConsultationInvoice invoice;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final (label, tone) = switch (invoice.status) {
      InvoiceStatus.issued => (l10n.invoiceStatusIssued, StatusTone.success),
      InvoiceStatus.cancelled => (
        l10n.invoiceStatusCancelled,
        StatusTone.brand,
      ),
      InvoiceStatus.replaced => (
        l10n.invoiceStatusReplaced,
        StatusTone.neutral,
      ),
    };
    final title = l10n.invoiceNumber(invoice.series, invoice.number);
    return InkWell(
      key: Key('consultation.invoice.${invoice.lookupCode}'),
      onTap: () =>
          context.push(Routes.invoicePdf(invoice.lookupCode, title: title)),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Space.sm),
        child: Row(
          children: [
            Icon(Icons.receipt_long_rounded, color: p.brand),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: theme.textTheme.titleSmall),
                  const SizedBox(height: 2),
                  Text(
                    '${l10n.invoiceIssuedOn(formatDate(invoice.issuedAt))} · '
                    '${formatVnd(invoice.totalAmount, l10n.localeName)}',
                    style: theme.textTheme.bodySmall,
                  ),
                  const SizedBox(height: Space.xs),
                  StatusPill(label: label, tone: tone),
                ],
              ),
            ),
            Icon(Icons.chevron_right_rounded, color: p.textSecondary),
          ],
        ),
      ),
    );
  }
}
