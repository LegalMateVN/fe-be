import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../services/core/api_exception.dart';
import '../../state/consultation_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';
import '../ui/dialogs.dart';
import '../ui/state_views.dart';

// A running consultation whose lawyer has not turned up yet — no message,
// no call (phase2-data-model.md §4, "Vắng mặt"), as the web's
// LawyerAbsenceCard. Until cancelFrom it says from when the client may
// give up; from then on it offers to cancel with everything back, which
// counts as the lawyer's no-show.
class LawyerAbsenceCard extends ConsumerStatefulWidget {
  const LawyerAbsenceCard({
    super.key,
    required this.consultation,
    required this.attendance,
  });

  final ClientConsultationDetail consultation;
  final ConsultationAttendance attendance;

  @override
  ConsumerState<LawyerAbsenceCard> createState() => _LawyerAbsenceCardState();
}

class _LawyerAbsenceCardState extends ConsumerState<LawyerAbsenceCard> {
  Timer? _timer;
  late bool _open;
  bool _busy = false;

  @override
  void initState() {
    super.initState();
    _open = widget.attendance.canCancel;
    _schedule();
  }

  @override
  void didUpdateWidget(LawyerAbsenceCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.attendance.cancelFrom != widget.attendance.cancelFrom ||
        oldWidget.attendance.canCancel != widget.attendance.canCancel) {
      _open = widget.attendance.canCancel;
      _schedule();
    }
  }

  // Opens on time without a refresh; the backend checks again on the press.
  void _schedule() {
    _timer?.cancel();
    if (_open) return;
    final wait = widget.attendance.cancelFrom.difference(DateTime.now());
    _timer = Timer(wait.isNegative ? Duration.zero : wait, () {
      if (mounted) setState(() => _open = true);
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  Future<void> _cancel() async {
    final l10n = AppLocalizations.of(context);
    final amount = formatVnd(widget.consultation.paidAmount, l10n.localeName);
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.consultationAbsenceConfirmTitle,
      message: l10n.consultationAbsenceConfirmMessage(amount),
      confirmLabel: l10n.consultationAbsenceCancel,
      cancelLabel: l10n.cancel,
      destructive: true,
    );
    if (!confirmed || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref
          .read(clientConsultationProvider(widget.consultation.slug).notifier)
          .cancelForAbsence();
    } on ApiException catch (error) {
      if (mounted) {
        showToast(context, errorMessage(AppLocalizations.of(context), error));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final amount = formatVnd(widget.consultation.paidAmount, l10n.localeName);
    return AppCard(
      key: const Key('consultation.absence'),
      color: p.warningSoft,
      bordered: false,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.person_off_outlined, color: p.warning),
              const SizedBox(width: Space.xs),
              Expanded(
                child: Text(
                  l10n.consultationAbsenceTitle,
                  style: theme.textTheme.titleSmall,
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.xs),
          Text(
            _open
                ? l10n.consultationAbsenceCancellable(amount)
                : l10n.consultationAbsenceWaiting(
                    formatDateTime(widget.attendance.cancelFrom),
                  ),
            style: theme.textTheme.bodySmall,
          ),
          if (_open) ...[
            const SizedBox(height: Space.sm),
            AppButton(
              key: const Key('consultation.absenceCancel'),
              label: l10n.consultationAbsenceCancel,
              variant: AppButtonVariant.brand,
              compact: true,
              loading: _busy,
              onPressed: _busy ? null : _cancel,
            ),
          ],
        ],
      ),
    );
  }
}
