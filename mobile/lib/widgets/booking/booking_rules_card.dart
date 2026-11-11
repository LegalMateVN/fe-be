import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/booking.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/titled_card.dart';

// The platform's rules under the form: wallet hold, response time,
// cancelling, the written outcome.
class BookingRulesCard extends StatelessWidget {
  const BookingRulesCard({super.key, required this.rules});

  final BookingRules rules;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final style = Theme.of(context).textTheme.bodySmall;
    return TitledCard(
      title: l10n.bookingRulesTitle,
      child: Column(
        children: [
          for (final rule in [
            l10n.bookingRuleWallet,
            l10n.bookingRuleRespond(
              rules.requestResponseHours,
              rules.instantResponseMinutes,
            ),
            l10n.bookingRuleCancel(rules.cancelCutoffMinutes),
            l10n.bookingRuleSummary,
          ])
            Padding(
              padding: const EdgeInsets.only(bottom: Space.xs),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(Icons.verified_user_outlined, size: 16, color: p.brand),
                  const SizedBox(width: Space.xs),
                  Expanded(child: Text(rule, style: style)),
                ],
              ),
            ),
        ],
      ),
    );
  }
}
