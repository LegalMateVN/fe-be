import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_service.dart';
import '../../state/lawyer_service_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/new_lawyer_fee.dart';
import '../ui/app_card.dart';

// The new-lawyer fee while it runs (accountant-voucher.md § B8 L1), the
// web's new-lawyer-fee-card.tsx: the lower fee, when it stops and a
// countdown. Gone at the end, never shown to a lawyer without one. Under
// it, each fee programme the lawyer is in that lowers their fee now (L2).
class NewLawyerFeeCard extends ConsumerWidget {
  const NewLawyerFeeCard({super.key, required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final myFee = ref.watch(myLawyerFeeProvider).value;
    if (myFee == null) return const SizedBox.shrink();
    final fee = myFee.newLawyerFee;
    final now = DateTime.now();
    final programmes = [
      for (final offer in myFee.feePromotions)
        if (offer.endsAt.isAfter(now)) offer,
    ];
    if (fee == null && programmes.isEmpty) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (fee != null) _Countdown(fee: fee, onTap: onTap),
        for (final offer in programmes)
          _Programme(
            offer: offer,
            standardPercent: myFee.platformFeePercent,
            onTap: onTap,
          ),
      ],
    );
  }
}

class _Programme extends StatelessWidget {
  const _Programme({
    required this.offer,
    required this.standardPercent,
    required this.onTap,
  });

  final FeePromotionOffer offer;
  final num standardPercent;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final percent = _percent(offer.percent);
    final max = offer.maxConsultations;
    return Padding(
      padding: const EdgeInsets.only(bottom: Space.md),
      child: AppCard(
        key: Key('lawyer.feePromotion.${offer.id}'),
        bordered: false,
        shadow: true,
        onTap: onTap,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: p.brand.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(Radii.sm),
              ),
              child: Icon(Icons.percent_rounded, color: p.brand, size: 24),
            ),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l10n.feePromotionCardTitle(offer.name, percent),
                    style: theme.textTheme.titleSmall,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    [
                      l10n.feePromotionCardBody(
                        percent,
                        formatFeeEnd(offer.endsAt),
                        _percent(standardPercent),
                      ),
                      if (max != null)
                        l10n.feePromotionCardLimit(max, offer.remaining ?? 0),
                    ].join(' '),
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Countdown extends StatefulWidget {
  const _Countdown({required this.fee, required this.onTap});

  final NewLawyerFee fee;
  final VoidCallback onTap;

  @override
  State<_Countdown> createState() => _CountdownState();
}

class _CountdownState extends State<_Countdown> {
  late final Timer _timer;
  var _now = DateTime.now();

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(
      const Duration(seconds: 1),
      (_) => setState(() => _now = DateTime.now()),
    );
  }

  @override
  void dispose() {
    _timer.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final fee = widget.fee;
    final left = fee.endsAt.difference(_now);
    if (left <= Duration.zero) return const SizedBox.shrink();

    String two(int n) => n.toString().padLeft(2, '0');
    final clock =
        '${two(left.inHours % 24)}:${two(left.inMinutes % 60)}:${two(left.inSeconds % 60)}';
    final days = left.inDays;
    final percent = _percent(fee.percent);

    return Padding(
      padding: const EdgeInsets.only(bottom: Space.md),
      child: AppCard(
        key: const Key('lawyer.newLawyerFee'),
        bordered: false,
        shadow: true,
        onTap: widget.onTap,
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: p.success.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(Radii.sm),
              ),
              child: Icon(Icons.percent_rounded, color: p.success, size: 24),
            ),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    l10n.newLawyerFeeCardTitle(percent),
                    style: theme.textTheme.titleSmall,
                  ),
                  const SizedBox(height: 2),
                  Text(
                    l10n.newLawyerFeeCardBody(
                      percent,
                      formatFeeEnd(fee.endsAt),
                      _percent(fee.standardPercent),
                    ),
                    style: theme.textTheme.bodySmall,
                  ),
                  const SizedBox(height: Space.xs),
                  Text(
                    days > 0 ? '${l10n.newLawyerFeeDays(days)} $clock' : clock,
                    key: const Key('lawyer.newLawyerFee.countdown'),
                    style: theme.textTheme.titleMedium?.copyWith(
                      color: p.success,
                      fontWeight: FontWeight.w700,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

String _percent(num value) =>
    value == value.roundToDouble() ? '${value.toInt()}' : '$value';
