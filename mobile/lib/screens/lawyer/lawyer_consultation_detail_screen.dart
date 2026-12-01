import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../state/lawyer_area_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/consultation/open_chat_card.dart';
import '../../widgets/consultation/outcome_card.dart';
import '../../widgets/consultation/report_tile.dart';
import '../../widgets/consultation/review_view.dart';
import '../../widgets/lawyer/lawyer_consultation_card.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/titled_card.dart';

// One consultation of the lawyer (mobile-app.md §8.3), the web's
// /lawyer/consultations/[slug]: the client, status, money and actions,
// the way to the chat room, the outcome sent, the client's dispute and
// review, the issue.
class LawyerConsultationDetailScreen extends ConsumerWidget {
  const LawyerConsultationDetailScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final title = l10n.consultationDetailTitle;
    final detail = ref.watch(lawyerConsultationProvider(slug));
    final consultation = detail.value;
    if (consultation == null) {
      return DetailScaffold(
        title: title,
        body: detail.hasError
            ? ErrorState(
                error: detail.error,
                onRetry: () => ref.invalidate(lawyerConsultationProvider(slug)),
              )
            : const LoadingView(),
      );
    }
    return DetailScaffold(
      title: title,
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(lawyerConsultationProvider(slug).future),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            Space.page,
            Space.md,
            Space.page,
            Space.xl,
          ),
          children: [
            LawyerConsultationCard(consultation: consultation),
            for (final section in _sections(l10n, consultation)) ...[
              const SizedBox(height: Space.md),
              section,
            ],
            const SizedBox(height: Space.md),
            TitledCard(
              title: l10n.lawyerConsultationProblemTitle,
              child: Text(
                consultation.problemDescription,
                key: const Key('lawyerConsultation.problem'),
                style: Theme.of(context).textTheme.bodyMedium,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

// The cards under the overview, each only when it applies (as on the web).
List<Widget> _sections(AppLocalizations l10n, LawyerConsultationDetail c) => [
  if (c.conversationSlug case final room?)
    OpenChatCard(
      conversationSlug: room,
      canCall:
          c.channel == ConsultationChannel.call &&
          c.status == ConsultationStatus.inProgress,
      callLabel: l10n.lawyerConsultationCallClient,
    ),
  if (c.outcome case final outcome?) OutcomeCard(outcome: outcome),
  if (c.dispute case final dispute?)
    TitledCard(
      key: const Key('lawyerConsultation.dispute'),
      title: l10n.lawyerDisputeTitle,
      child: ReportTile(report: dispute),
    ),
  if (c.review case final review?)
    TitledCard(
      key: const Key('lawyerConsultation.review'),
      title: l10n.lawyerClientReviewTitle,
      child: ReviewView(review: review),
    ),
];
