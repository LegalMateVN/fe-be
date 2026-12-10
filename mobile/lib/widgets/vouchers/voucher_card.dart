import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/voucher.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';

// A voucher as a ticket, like the web's "Ví voucher" card: what it takes off
// on the left, the campaign and its conditions on the right. Faded once
// used or expired.
class VoucherCard extends StatelessWidget {
  const VoucherCard({super.key, required this.voucher, required this.now});

  final MyVoucher voucher;
  // When the list was opened: whether a voucher can be used yet.
  final DateTime now;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final lang = l10n.localeName;
    final usable = voucher.usable;
    final notYet = usable && voucher.startsAt.isAfter(now);

    final conditions = [
      if (voucher.minPrice > 0)
        l10n.voucherMinPrice(formatVnd(voucher.minPrice, lang)),
      if (voucher.appliesTo == 'scheduled') l10n.voucherAppliesScheduled,
      if (voucher.appliesTo == 'instant') l10n.voucherAppliesInstant,
      if (voucher.firstBookingOnly) l10n.voucherFirstBooking,
    ];
    final when = switch (voucher.status) {
      UserVoucherStatus.used => l10n.voucherUsedAt(
        formatDateTime(voucher.usedAt ?? voucher.endsAt),
      ),
      UserVoucherStatus.expired => l10n.voucherExpiredAt(
        formatDateTime(voucher.endsAt),
      ),
      UserVoucherStatus.available =>
        notYet
            ? l10n.voucherStartsAt(formatDateTime(voucher.startsAt))
            : l10n.voucherExpiresAt(formatDateTime(voucher.endsAt)),
    };

    return Opacity(
      opacity: usable ? 1 : 0.6,
      child: Container(
        key: Key('voucher.${voucher.id}'),
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: p.surface,
          borderRadius: Radii.card,
          border: Border.all(color: p.border),
        ),
        child: IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                width: 104,
                color: usable ? p.brand : p.surfaceMuted,
                padding: const EdgeInsets.symmetric(
                  horizontal: Space.xs,
                  vertical: Space.md,
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      Icons.confirmation_number_outlined,
                      color: usable ? p.onBrand : p.textSecondary,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      l10n.voucherDiscountWord,
                      style: theme.textTheme.labelSmall?.copyWith(
                        color: usable ? p.onBrand : p.textSecondary,
                      ),
                    ),
                    Text(
                      voucher.percent
                          ? '${voucher.discountValue}%'
                          : formatVnd(voucher.discountValue, lang),
                      textAlign: TextAlign.center,
                      style: theme.textTheme.titleMedium?.copyWith(
                        fontWeight: FontWeight.w700,
                        color: usable ? p.onBrand : p.textSecondary,
                      ),
                    ),
                  ],
                ),
              ),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.all(Space.sm),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        voucher.name,
                        style: theme.textTheme.titleSmall?.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      if (voucher.percent && voucher.maxDiscount != null)
                        Text(
                          l10n.voucherMaxDiscount(
                            formatVnd(voucher.maxDiscount!, lang),
                          ),
                          style: theme.textTheme.bodySmall,
                        ),
                      if (voucher.description != null &&
                          voucher.description!.isNotEmpty)
                        Text(
                          voucher.description!,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.bodySmall,
                        ),
                      if (conditions.isNotEmpty) ...[
                        const SizedBox(height: 4),
                        Wrap(
                          spacing: 4,
                          runSpacing: 4,
                          children: [
                            for (final condition in conditions)
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 6,
                                  vertical: 2,
                                ),
                                decoration: BoxDecoration(
                                  borderRadius: BorderRadius.circular(4),
                                  border: Border.all(
                                    color: p.brand.withValues(alpha: 0.4),
                                  ),
                                ),
                                child: Text(
                                  condition,
                                  style: theme.textTheme.labelSmall?.copyWith(
                                    color: p.brand,
                                  ),
                                ),
                              ),
                          ],
                        ),
                      ],
                      const SizedBox(height: 4),
                      Text(
                        when,
                        style: theme.textTheme.bodySmall?.copyWith(
                          color: usable && !notYet ? p.warning : null,
                        ),
                      ),
                      Text(
                        voucher.granted
                            ? l10n.voucherSourceGranted
                            : l10n.voucherSourceCode(voucher.code ?? ''),
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: p.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
