import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../ui/status_pill.dart';

// Where a consultation stands, coloured as the web's status badge.
class ConsultationStatusPill extends StatelessWidget {
  const ConsultationStatusPill({super.key, required this.status});

  final ConsultationStatus status;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final (label, tone) = switch (status) {
      ConsultationStatus.requested => (
        l10n.consultationStatusRequested,
        StatusTone.warning,
      ),
      ConsultationStatus.confirmed => (
        l10n.consultationStatusConfirmed,
        StatusTone.info,
      ),
      ConsultationStatus.inProgress => (
        l10n.consultationStatusInProgress,
        StatusTone.success,
      ),
      ConsultationStatus.awaitingSummary => (
        l10n.consultationStatusAwaitingSummary,
        StatusTone.warning,
      ),
      ConsultationStatus.completed => (
        l10n.consultationStatusCompleted,
        StatusTone.success,
      ),
      ConsultationStatus.rejected => (
        l10n.consultationStatusRejected,
        StatusTone.neutral,
      ),
      ConsultationStatus.expired => (
        l10n.consultationStatusExpired,
        StatusTone.neutral,
      ),
      ConsultationStatus.cancelled => (
        l10n.consultationStatusCancelled,
        StatusTone.neutral,
      ),
      ConsultationStatus.disputed => (
        l10n.consultationStatusDisputed,
        StatusTone.brand,
      ),
    };
    return StatusPill(
      key: const Key('consultation.status'),
      label: label,
      tone: tone,
    );
  }
}
