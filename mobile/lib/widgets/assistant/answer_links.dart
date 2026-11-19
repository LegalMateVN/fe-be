import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../router/lawyer_links.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';

// The icon of each page, as the lawyer tabs and menus show it.
IconData _iconFor(String location) {
  if (location.startsWith(Routes.lawyerConsultations)) {
    return Icons.event_note_rounded;
  }
  if (location == Routes.lawyerEarnings) return Icons.savings_outlined;
  if (location.startsWith(Routes.wallet)) {
    return Icons.account_balance_wallet_rounded;
  }
  if (location.startsWith(Routes.lawyerServices)) return Icons.list_alt_rounded;
  if (location == Routes.lawyerSchedule) return Icons.calendar_month_outlined;
  if (location == Routes.lawyerPreview) return Icons.visibility_outlined;
  return Icons.arrow_outward_rounded;
}

// "Xem chi tiết" under a lawyer's data answer (status staff_data): the
// pages the numbers came from, opened in the app — the assistant itself
// only reads. A page the app doesn't have is left out.
class AnswerLinks extends StatelessWidget {
  const AnswerLinks({super.key, required this.links});

  final List<ChatLink> links;

  @override
  Widget build(BuildContext context) {
    final routes = [
      for (final link in links)
        if (lawyerAppRouteFor(link.href) case final route?) (link, route),
    ];
    if (routes.isEmpty) return const SizedBox.shrink();
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Column(
      key: const Key('answer.links'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          l10n.answerSeeDetails,
          style: theme.textTheme.labelMedium?.copyWith(color: p.textSecondary),
        ),
        const SizedBox(height: Space.xs),
        Wrap(
          spacing: Space.xs,
          runSpacing: Space.xs,
          children: [
            for (final (link, route) in routes)
              AppCard(
                key: Key('answer.link.${link.href}'),
                padding: const EdgeInsets.symmetric(
                  horizontal: Space.sm,
                  vertical: Space.xs,
                ),
                onTap: () => route.open(context),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(_iconFor(route.location), size: 18, color: p.brand),
                    const SizedBox(width: Space.xs),
                    Flexible(
                      child: Text(
                        link.label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.labelLarge,
                      ),
                    ),
                    const SizedBox(width: 4),
                    Icon(
                      Icons.chevron_right_rounded,
                      size: 18,
                      color: p.textSecondary,
                    ),
                  ],
                ),
              ),
          ],
        ),
      ],
    );
  }
}
