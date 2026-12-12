import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../state/consultation_state.dart';
import '../../utils/format.dart';
import 'reason_sheet.dart';

// Confirms cancelling a booking (or withdrawing an instant request), with
// an optional reason for the lawyer. True once it is cancelled.
abstract final class CancelConsultationSheet {
  static Future<bool> show(
    BuildContext context,
    WidgetRef ref,
    ClientConsultation consultation,
  ) {
    final l10n = AppLocalizations.of(context);
    final instant = consultation.mode == ConsultationMode.instant;
    return ReasonSheet(
      title: instant
          ? l10n.consultationWithdrawTitle
          : l10n.consultationCancelTitle,
      description: l10n.consultationCancelDescription(
        formatVnd(consultation.paidAmount, l10n.localeName),
      ),
      reasonLabel: l10n.consultationReasonLabel,
      confirmLabel: instant
          ? l10n.consultationWithdraw
          : l10n.consultationCancel,
      errorFallback: l10n.consultationCancelError,
      fieldKey: const Key('consultation.cancelReason'),
      confirmKey: const Key('consultation.cancelConfirm'),
      onConfirm: (reason) => ref
          .read(clientConsultationProvider(consultation.slug).notifier)
          .cancel(reason: reason),
    ).show(context);
  }
}
