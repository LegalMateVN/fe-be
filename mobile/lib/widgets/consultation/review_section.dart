import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/titled_card.dart';
import 'review_form.dart';
import 'review_view.dart';

// The client's say on how it went: a form until they've reviewed, then
// their review with "Edit".
class ReviewSection extends StatefulWidget {
  const ReviewSection({super.key, required this.consultation});

  final ClientConsultationDetail consultation;

  @override
  State<ReviewSection> createState() => _ReviewSectionState();
}

class _ReviewSectionState extends State<ReviewSection> {
  var _editing = false;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final review = widget.consultation.review;
    final showForm = review == null || _editing;
    return TitledCard(
      key: const Key('consultation.review'),
      title: review == null
          ? l10n.consultationReviewTitle
          : l10n.consultationReviewYours,
      actionLabel: review != null && !_editing
          ? l10n.consultationReviewEdit
          : null,
      onAction: () => setState(() => _editing = true),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (review == null) ...[
            Text(
              l10n.consultationReviewPrompt,
              style: Theme.of(context).textTheme.bodySmall,
            ),
            const SizedBox(height: Space.xs),
          ],
          if (showForm)
            ReviewForm(
              slug: widget.consultation.slug,
              initial: review,
              onCancel: review == null
                  ? null
                  : () => setState(() => _editing = false),
              onSaved: () => setState(() => _editing = false),
            )
          else
            ReviewView(review: review),
        ],
      ),
    );
  }
}
