import 'package:intl/intl.dart';

import '../l10n/generated/app_localizations.dart';
import '../models/lawyer_service.dart';
import 'format.dart';

// The new-lawyer fee (accountant-voucher.md § B8 L1), as
// frontend/lib/new-lawyer-fee.ts: a lower platform fee for a lawyer's
// first days, fixed for every consultation a client hires them for then.

// "14:00 12/12".
String formatFeeEnd(DateTime endsAt) =>
    DateFormat('HH:mm dd/MM').format(endsAt.toLocal());

// A consultation hired while the new-lawyer fee ran.
bool hasNewLawyerFee(num feePercent, num standardPercent) =>
    feePercent < standardPercent;

// "93%" from a fee of 7%: what the lawyer keeps.
String keepPercent(num feePercent) {
  final keep = ((100 - feePercent) * 100).round() / 100;
  return '${keep == keep.roundToDouble() ? keep.toInt() : keep}%';
}

// "7% fee · new-member offer", "5% fee · Land law month" or "10% fee", on
// the earnings and the consultation's own page.
String feeLabel(
  AppLocalizations l10n,
  num feePercent,
  num standardPercent, [
  String? feePromotionName,
]) {
  final percent = _percent(feePercent);
  if (feePromotionName != null && feePromotionName.isNotEmpty) {
    return l10n.feePromotionLabel(percent, feePromotionName);
  }
  return hasNewLawyerFee(feePercent, standardPercent)
      ? l10n.newLawyerFeePromoLabel(percent)
      : l10n.newLawyerFeeLabel(percent);
}

// One lower fee running for the lawyer: the new-lawyer fee (no name) or a
// fee programme.
class LowerFee {
  const LowerFee({
    required this.percent,
    required this.endsAt,
    this.name,
    this.remaining,
  });

  final num percent;
  final DateTime endsAt;
  final String? name;
  final int? remaining;
}

// Every lower fee running, the one a client is charged now first (the
// backend's hireFee order: lowest, the new-lawyer fee on a tie, then the
// soonest to end).
List<LowerFee> lowerFees(ServiceRules rules) {
  final standard = rules.platformFeePercent;
  final promo = rules.newLawyerFee;
  final all = [
    if (promo != null && hasNewLawyerFee(promo.percent, standard))
      LowerFee(percent: promo.percent, endsAt: promo.endsAt),
    for (final offer in rules.feePromotions)
      if (offer.remaining != 0 && offer.percent < standard)
        LowerFee(
          percent: offer.percent,
          endsAt: offer.endsAt,
          name: offer.name,
          remaining: offer.remaining,
        ),
  ];
  all.sort((a, b) {
    final byPercent = a.percent.compareTo(b.percent);
    if (byPercent != 0) return byPercent;
    if ((a.name == null) != (b.name == null)) return a.name == null ? -1 : 1;
    return a.endsAt.compareTo(b.endsAt);
  });
  return all;
}

// "You receive 465,000 ₫ (93%) until 14:00 12/12, then 450,000 ₫ (90%)"
// while a lower fee runs (a programme names itself, and says how many
// consultations are left at it), else "You receive 450,000 ₫ (90%)".
// "Then" is the next lower fee still running at that time, or the
// standard one.
String youReceiveText(AppLocalizations l10n, int price, ServiceRules rules) {
  final money = l10n.localeName;
  final standard = rules.platformFeePercent;
  final fees = lowerFees(rules);
  if (fees.isEmpty) {
    return l10n.newLawyerFeeYouReceive(
      formatVnd(rules.earning(price), money),
      keepPercent(standard),
    );
  }
  final best = fees.first;
  final next = fees.skip(1).where((fee) => fee.endsAt.isAfter(best.endsAt));
  final afterPercent = next.isEmpty ? standard : next.first.percent;
  final amount = formatVnd(rules.earning(price, best.percent), money);
  final after = formatVnd(rules.earning(price, afterPercent), money);
  final name = best.name;
  if (name == null) {
    return l10n.newLawyerFeeYouReceivePromo(
      amount,
      keepPercent(best.percent),
      formatFeeEnd(best.endsAt),
      after,
      keepPercent(afterPercent),
    );
  }
  final remaining = best.remaining;
  return remaining == null
      ? l10n.feePromotionYouReceive(
          amount,
          keepPercent(best.percent),
          name,
          formatFeeEnd(best.endsAt),
          after,
          keepPercent(afterPercent),
        )
      : l10n.feePromotionYouReceiveLimited(
          amount,
          keepPercent(best.percent),
          name,
          formatFeeEnd(best.endsAt),
          remaining,
          after,
          keepPercent(afterPercent),
        );
}

String _percent(num value) =>
    value == value.roundToDouble() ? '${value.toInt()}' : '$value';
