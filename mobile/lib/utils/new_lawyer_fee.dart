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

// "7% fee · new-member offer" or "10% fee", on the earnings and the
// consultation's own page.
String feeLabel(AppLocalizations l10n, num feePercent, num standardPercent) {
  final percent = _percent(feePercent);
  return hasNewLawyerFee(feePercent, standardPercent)
      ? l10n.newLawyerFeePromoLabel(percent)
      : l10n.newLawyerFeeLabel(percent);
}

// "You receive 465,000 ₫ (93%) until 14:00 12/12, then 450,000 ₫ (90%)"
// while the new-lawyer fee runs, else "You receive 450,000 ₫ (90%)".
String youReceiveText(AppLocalizations l10n, int price, ServiceRules rules) {
  final money = l10n.localeName;
  final standard = rules.platformFeePercent;
  final after = formatVnd(rules.earning(price), money);
  final promo = rules.newLawyerFee;
  if (promo == null || !hasNewLawyerFee(promo.percent, standard)) {
    return l10n.newLawyerFeeYouReceive(after, keepPercent(standard));
  }
  return l10n.newLawyerFeeYouReceivePromo(
    formatVnd(rules.earning(price, promo.percent), money),
    keepPercent(promo.percent),
    formatFeeEnd(promo.endsAt),
    after,
    keepPercent(standard),
  );
}

String _percent(num value) =>
    value == value.roundToDouble() ? '${value.toInt()}' : '$value';
