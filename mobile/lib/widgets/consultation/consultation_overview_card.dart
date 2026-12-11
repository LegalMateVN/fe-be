import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../models/lawyer_query.dart';
import '../../router/routes.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart';
import '../../utils/format.dart';
import '../ui/app_avatar.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';
import '../ui/info_row.dart';
import 'cancel_consultation_sheet.dart';
import 'consultation_notice.dart';
import 'consultation_status_pill.dart';

// The top card of a client's consultation: the lawyer, the status and what
// it means, what was booked and paid, and cancelling / withdrawing while
// the backend allows it.
class ConsultationOverviewCard extends ConsumerWidget {
  const ConsultationOverviewCard({super.key, required this.consultation});

  final ClientConsultation consultation;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final c = consultation;
    final lawyer = c.lawyer;
    final name = lawyer.name ?? l10n.consultationDeletedAccount;
    final instant = c.mode == ConsultationMode.instant;
    final minutes = c.endAt.difference(c.startAt).inMinutes;
    return AppCard(
      bordered: false,
      shadow: true,
      padding: const EdgeInsets.all(Space.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              AppAvatar(name: name, imageUrl: lawyer.avatarUrl, viewable: true),
              const SizedBox(width: Space.sm),
              Expanded(
                child: InkWell(
                  onTap: lawyer.isDeleted
                      ? null
                      : () => context.push(Routes.lawyerProfile(lawyer.slug)),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        l10n.bookingLawyer,
                        style: theme.textTheme.bodySmall,
                      ),
                      Text(name, style: theme.textTheme.titleMedium),
                    ],
                  ),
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
          ConsultationNotice(consultation: c),
          const SizedBox(height: Space.xs),
          InfoRow(label: l10n.bookingSummaryService, value: c.serviceName),
          InfoRow(
            label: l10n.bookingSummaryTime,
            value: formatConsultationTime(c.startAt, c.endAt, l10n.localeName),
          ),
          InfoRow(
            label: l10n.bookingSummaryChannel,
            value:
                '${c.channel == ConsultationChannel.call ? l10n.channelChatAndCall : l10n.bookingChannelChat}'
                ' · ${l10n.minutes(minutes)}',
          ),
          // A voucher (V3): the price, what it took off, what was paid.
          if (c.discountAmount > 0) ...[
            InfoRow(
              label: l10n.voucherServicePrice,
              value: formatVnd(c.price, l10n.localeName),
            ),
            InfoRow(
              key: const Key('consultation.discount'),
              label: c.voucherLabel == null
                  ? l10n.voucherDiscount
                  : l10n.voucherDiscountNamed(c.voucherLabel!),
              value: '−${formatVnd(c.discountAmount, l10n.localeName)}',
            ),
          ],
          InfoRow(
            label: l10n.consultationPaid,
            value: formatVnd(c.paidAmount, l10n.localeName),
          ),
          if (instant &&
              (c.status == ConsultationStatus.rejected ||
                  c.status == ConsultationStatus.expired)) ...[
            const SizedBox(height: Space.sm),
            AppButton(
              key: const Key('consultation.findAnother'),
              label: l10n.consultationFindAnother,
              icon: Icons.bolt_rounded,
              variant: AppButtonVariant.outline,
              onPressed: () {
                ref
                    .read(lawyerSearchProvider.notifier)
                    .search(const LawyerQuery(availableNow: true));
                context.go(Routes.lawyers);
              },
            ),
          ],
          if (c.canCancel) ...[
            Divider(height: Space.xl, color: p.border),
            Text(
              c.cancelDeadline == null
                  ? l10n.consultationCancelInstantHint
                  : l10n.consultationCancelUntil(
                      formatDateTime(c.cancelDeadline!),
                    ),
              style: theme.textTheme.bodySmall,
            ),
            const SizedBox(height: Space.sm),
            AppButton(
              key: const Key('consultation.cancel'),
              label: instant
                  ? l10n.consultationWithdraw
                  : l10n.consultationCancel,
              icon: Icons.event_busy_outlined,
              variant: AppButtonVariant.brand,
              onPressed: () => CancelConsultationSheet.show(context, ref, c),
            ),
          ],
        ],
      ),
    );
  }
}
