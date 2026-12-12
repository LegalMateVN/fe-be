import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_area_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart';
import '../../utils/format.dart';
import '../../utils/new_lawyer_fee.dart';
import '../consultation/consultation_status_pill.dart';
import '../consultation/reason_sheet.dart';
import '../ui/app_avatar.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';
import '../ui/form_banner.dart';
import '../ui/info_row.dart';
import 'lawyer_consultation_notice.dart';
import 'outcome_sheet.dart';

// The top card of a lawyer's consultation, as the web's
// /lawyer/consultations/[slug]: the client, the status and what it means,
// what was booked, the split of the price, and what the lawyer can do
// next (answer a request, cancel an accepted booking, send the outcome).
class LawyerConsultationCard extends ConsumerStatefulWidget {
  const LawyerConsultationCard({super.key, required this.consultation});

  final LawyerConsultationDetail consultation;

  @override
  ConsumerState<LawyerConsultationCard> createState() =>
      _LawyerConsultationCardState();
}

class _LawyerConsultationCardState
    extends ConsumerState<LawyerConsultationCard> {
  var _accepting = false;
  String? _error;

  LawyerConsultationController get _controller =>
      ref.read(lawyerConsultationProvider(widget.consultation.slug).notifier);

  Future<void> _accept() async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _accepting = true;
      _error = null;
    });
    try {
      await _controller.accept();
    } on ApiException catch (error) {
      if (mounted) {
        setState(
          () => _error = error.message ?? l10n.lawyerConsultationActionError,
        );
      }
    } finally {
      if (mounted) setState(() => _accepting = false);
    }
  }

  void _reject() {
    final l10n = AppLocalizations.of(context);
    setState(() => _error = null);
    ReasonSheet(
      title: l10n.lawyerConsultationRejectTitle,
      description: l10n.lawyerConsultationRejectDescription,
      reasonLabel: l10n.lawyerConsultationReasonOptional,
      confirmLabel: l10n.lawyerConsultationReject,
      errorFallback: l10n.lawyerConsultationActionError,
      confirmKey: const Key('lawyerConsultation.rejectConfirm'),
      onConfirm: (reason) => _controller.reject(reason: reason),
    ).show(context);
  }

  void _cancel() {
    final l10n = AppLocalizations.of(context);
    setState(() => _error = null);
    ReasonSheet(
      title: l10n.lawyerConsultationCancelTitle,
      description: l10n.lawyerConsultationCancelDescription,
      reasonLabel: l10n.lawyerConsultationReasonRequired,
      requiredMessage: l10n.lawyerConsultationReasonMissing,
      confirmLabel: l10n.lawyerConsultationCancel,
      errorFallback: l10n.lawyerConsultationActionError,
      confirmKey: const Key('lawyerConsultation.cancelConfirm'),
      onConfirm: (reason) => _controller.cancel(reason: reason),
    ).show(context);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final c = widget.consultation;
    final name = c.client.name ?? l10n.consultationDeletedAccount;
    final minutes = c.endAt.difference(c.startAt).inMinutes;
    final money = l10n.localeName;
    final hasActions = c.canRespond || c.canCancel || c.canSubmitSummary;
    return AppCard(
      bordered: false,
      shadow: true,
      padding: const EdgeInsets.all(Space.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              AppAvatar(
                name: name,
                imageUrl: c.client.avatarUrl,
                viewable: true,
              ),
              const SizedBox(width: Space.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      l10n.lawyerConsultationClient,
                      style: theme.textTheme.bodySmall,
                    ),
                    Text(name, style: theme.textTheme.titleMedium),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.sm),
          Align(
            alignment: Alignment.centerLeft,
            child: ConsultationStatusPill(status: c.status),
          ),
          const SizedBox(height: Space.sm),
          LawyerConsultationNotice(consultation: c),
          const SizedBox(height: Space.xs),
          InfoRow(label: l10n.bookingSummaryService, value: c.serviceName),
          InfoRow(
            label: l10n.bookingSummaryTime,
            value: formatConsultationTime(c.startAt, c.endAt, money),
          ),
          InfoRow(
            label: l10n.bookingSummaryChannel,
            value:
                '${c.channel == ConsultationChannel.call ? l10n.channelChatAndCall : l10n.bookingChannelChat}'
                ' · ${l10n.minutes(minutes)}',
          ),
          InfoRow(
            label: l10n.lawyerConsultationClientPays,
            value: formatVnd(c.price, money),
          ),
          InfoRow(
            key: const Key('lawyerConsultation.fee'),
            label: l10n.lawyerConsultationPlatformFee,
            value:
                '−${formatVnd(c.platformFee, money)}'
                ' (${feeLabel(l10n, c.platformFeePercent, c.standardFeePercent, c.feePromotionName)})',
          ),
          InfoRow(
            key: const Key('lawyerConsultation.earning'),
            label: l10n.lawyerConsultationEarning,
            value: formatVnd(c.lawyerEarning, money),
          ),
          if (_error != null) ...[
            const SizedBox(height: Space.sm),
            FormBanner.error(_error!),
          ],
          if (hasActions) Divider(height: Space.xl, color: p.border),
          if (c.canCancel && c.cancelDeadline != null) ...[
            Text(
              l10n.consultationCancelUntil(formatDateTime(c.cancelDeadline!)),
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: Space.sm),
          ],
          // One above the other: side by side, a narrow phone cut "Nhận
          // lịch" down to "Nhận ...".
          if (c.canRespond) ...[
            AppButton(
              key: const Key('lawyerConsultation.accept'),
              label: l10n.lawyerConsultationAccept,
              icon: Icons.event_available_rounded,
              variant: AppButtonVariant.brand,
              loading: _accepting,
              onPressed: _accept,
            ),
            const SizedBox(height: Space.xs),
            AppButton(
              key: const Key('lawyerConsultation.reject'),
              label: l10n.lawyerConsultationReject,
              icon: Icons.close_rounded,
              variant: AppButtonVariant.outline,
              onPressed: _accepting ? null : _reject,
            ),
          ],
          if (c.canCancel) ...[
            if (c.canRespond) const SizedBox(height: Space.sm),
            AppButton(
              key: const Key('lawyerConsultation.cancel'),
              label: l10n.lawyerConsultationCancel,
              icon: Icons.event_busy_outlined,
              variant: AppButtonVariant.outline,
              onPressed: _cancel,
            ),
          ],
          if (c.canSubmitSummary) ...[
            if (c.canRespond || c.canCancel) const SizedBox(height: Space.sm),
            AppButton(
              key: const Key('lawyerConsultation.outcome'),
              label: l10n.lawyerOutcomeOpen,
              icon: Icons.assignment_turned_in_outlined,
              variant: AppButtonVariant.brand,
              onPressed: () => OutcomeSheet.show(context, c.slug),
            ),
          ],
        ],
      ),
    );
  }
}
