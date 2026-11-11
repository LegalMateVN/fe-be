import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../models/lawyer.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/booking_slots.dart';
import '../../utils/format.dart';

// What will be booked: the lawyer (in the confirmation), service, time
// ("now" for an instant request), channel and length, and the total.
class BookingSummary extends StatelessWidget {
  const BookingSummary({
    super.key,
    required this.service,
    required this.channel,
    required this.instant,
    this.startAt,
    this.lawyerName,
  });

  final LawyerService service;
  final ConsultationChannel channel;
  final bool instant;
  final DateTime? startAt;
  final String? lawyerName;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final start = startAt;
    final time = instant
        ? l10n.bookingSummaryTimeNow
        : start == null
        ? '—'
        : formatConsultationTime(
            start,
            start.add(Duration(minutes: service.durationMinutes)),
            l10n.localeName,
          );
    final channelLabel = channel == ConsultationChannel.call
        ? l10n.channelChatAndCall
        : l10n.bookingChannelChat;
    return Container(
      padding: const EdgeInsets.all(Space.md),
      decoration: BoxDecoration(
        color: p.surfaceMuted,
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Column(
        children: [
          if (lawyerName != null) _Row(l10n.bookingLawyer, lawyerName!),
          _Row(l10n.bookingSummaryService, service.name),
          _Row(l10n.bookingSummaryTime, time),
          _Row(
            l10n.bookingSummaryChannel,
            '$channelLabel · ${l10n.minutes(service.durationMinutes)}',
          ),
          Divider(height: Space.md, color: p.border),
          Row(
            children: [
              Expanded(
                child: Text(
                  l10n.bookingSummaryTotal,
                  style: theme.textTheme.titleSmall,
                ),
              ),
              Text(
                formatVnd(service.price, l10n.localeName),
                key: const Key('booking.total'),
                style: theme.textTheme.titleLarge?.copyWith(color: p.brand),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _Row extends StatelessWidget {
  const _Row(this.label, this.value);

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.xs),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label, style: theme.textTheme.bodySmall),
          const SizedBox(width: Space.md),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: theme.textTheme.labelLarge,
            ),
          ),
        ],
      ),
    );
  }
}
