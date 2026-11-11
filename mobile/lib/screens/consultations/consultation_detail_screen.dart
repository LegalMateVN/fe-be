import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/auth_state.dart';
import '../../state/consultation_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/consultation/consultation_overview_card.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/titled_card.dart';

// One consultation of the client (mobile-app.md §8.2), the web's
// /consultations/[slug]. Step 4a: status with the instant countdown, what
// was booked, cancel / withdraw, the issue. Step 4b adds the chat entry,
// outcome, review, rebook and reports below.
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
