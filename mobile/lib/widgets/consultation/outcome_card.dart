import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/titled_card.dart';

// The lawyer's written outcome, the client's record of the consultation.
class OutcomeCard extends StatelessWidget {
  const OutcomeCard({super.key, required this.outcome});

  final ConsultationOutcome outcome;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final parts = [
      (l10n.consultationOutcomeSummary, outcome.summary),
      (l10n.consultationOutcomeLegalBasis, outcome.legalBasis),
      (l10n.consultationOutcomeRecommendations, outcome.recommendations),
    ];
    return TitledCard(
      key: const Key('consultation.outcome'),
      title: l10n.consultationOutcomeTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            formatDateTime(outcome.submittedAt),
            style: theme.textTheme.bodySmall,
          ),
          for (final (label, text) in parts) ...[
            const SizedBox(height: Space.sm),
            Text(label, style: theme.textTheme.titleSmall),
            const SizedBox(height: 2),
            Text(text, style: theme.textTheme.bodyMedium),
          ],
        ],
      ),
    );
  }
}
