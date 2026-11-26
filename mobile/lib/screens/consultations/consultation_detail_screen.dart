import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/auth_state.dart';
import '../../state/consultation_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../models/consultation.dart';
import '../../widgets/consultation/consultation_overview_card.dart';
import '../../widgets/consultation/invoices_section.dart';
import '../../widgets/consultation/lawyer_absence_card.dart';
import '../../widgets/consultation/open_chat_card.dart';
import '../../widgets/consultation/outcome_card.dart';
import '../../widgets/consultation/rebook_card.dart';
import '../../widgets/consultation/reports_section.dart';
import '../../widgets/consultation/review_section.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/titled_card.dart';

// One consultation of the client (mobile-app.md §8.2), the web's
// /consultations/[slug]: status (with the instant countdown), what was
// booked, cancel / withdraw, the way to the chat, "book again", the
// lawyer's outcome, the review, reports and disputes, the issue.
class ConsultationDetailScreen extends ConsumerWidget {
  const ConsultationDetailScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final title = l10n.consultationDetailTitle;
    if (ref.watch(authControllerProvider) is! SignedIn) {
      return DetailScaffold(
        title: title,
        body: SignInPrompt(
          icon: Icons.event_note_outlined,
          message: l10n.consultationSignIn,
        ),
      );
    }
    final detail = ref.watch(clientConsultationProvider(slug));
    final consultation = detail.value;
    if (consultation == null) {
      return DetailScaffold(
        title: title,
        body: detail.hasError
            ? ErrorState(
                error: detail.error,
                onRetry: () => ref.invalidate(clientConsultationProvider(slug)),
              )
            : const LoadingView(),
      );
    }
    return DetailScaffold(
      title: title,
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(clientConsultationProvider(slug).future),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(
            Space.page,
            Space.md,
            Space.page,
            Space.xl,
          ),
          children: [
            ConsultationOverviewCard(consultation: consultation),
            for (final section in _sections(consultation)) ...[
              const SizedBox(height: Space.md),
              section,
            ],
            const SizedBox(height: Space.md),
            TitledCard(
              title: l10n.consultationProblemTitle,
              child: Text(
                consultation.problemDescription,
                key: const Key('consultation.problem'),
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
List<Widget> _sections(ClientConsultationDetail c) => [
  if (c.attendance case final attendance? when !attendance.lawyerPresent)
    LawyerAbsenceCard(consultation: c, attendance: attendance),
  if (c.conversationSlug case final room?)
    OpenChatCard(
      conversationSlug: room,
      canCall:
          c.channel == ConsultationChannel.call &&
          c.status == ConsultationStatus.inProgress,
    ),
  if (c.rebook case final rebook?)
    RebookCard(lawyerSlug: c.lawyer.slug, rebook: rebook, channel: c.channel),
  if (c.outcome case final outcome?) OutcomeCard(outcome: outcome),
  if (c.invoices.isNotEmpty) InvoicesSection(invoices: c.invoices),
  if (c.canReview || c.review != null) ReviewSection(consultation: c),
  if (c.canReport || c.canDispute || c.reports.isNotEmpty)
    ReportsSection(consultation: c),
];
