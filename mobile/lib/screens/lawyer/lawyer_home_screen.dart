import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../models/consultation.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../state/earnings_state.dart';
import '../../state/lawyer_area_state.dart';
import '../../state/lawyer_service_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/home/quick_actions_card.dart';
import '../../widgets/lawyer/available_now_card.dart';
import '../../widgets/lawyer/earnings_overview.dart';
import '../../widgets/lawyer/lawyer_todo_card.dart';
import '../../widgets/lawyer/new_lawyer_fee_card.dart';
import '../../widgets/lawyer/verification_banner.dart';
import '../../widgets/layout/hero_scaffold.dart';
import '../../widgets/layout/hero_top_bar.dart';
import '../../widgets/ui/circle_icon_button.dart';

// The lawyer's overview (mobile-app.md §8.3): profile review status, the
// "ready for an instant consultation" switch, what is waiting for them,
// their earnings in short, shortcuts to the lawyer tabs and the AI
// assistant.
class LawyerHomeScreen extends ConsumerWidget {
  const LawyerHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final auth = ref.watch(authControllerProvider);
    final name = auth is SignedIn ? auth.user.name : '';
    final overview = ref.watch(myLawyerOverviewProvider).value;
    final unread = ref.watch(unreadNotificationsProvider).value ?? 0;

    return HeroScaffold(
      gradientHeight: 300,
      onRefresh: () async {
        ref
          ..invalidate(myLawyerOverviewProvider)
          ..invalidate(availableNowProvider)
          ..invalidate(lawyerTodoProvider)
          ..invalidate(earningsSummaryProvider)
          ..invalidate(myLawyerFeeProvider)
          ..invalidate(unreadNotificationsProvider);
      },
      children: [
        HeroTopBar(
          title: l10n.lawyerHello(name),
          actions: [
            CircleIconButton(
              key: const Key('home.bell'),
              icon: Icons.notifications_none_rounded,
              tone: CircleIconTone.light,
              badge: unread,
              onPressed: () => context.push(Routes.notifications),
            ),
          ],
        ),
        const SizedBox(height: Space.md),
        if (overview != null) ...[
          VerificationBanner(
            overview: overview,
            onTap: () => context.push(Routes.lawyerPractice),
          ),
          const SizedBox(height: Space.md),
        ],
        NewLawyerFeeCard(onTap: () => context.push(Routes.lawyerServices)),
        const AvailableNowCard(),
        const SizedBox(height: Space.md),
        const LawyerTodoCard(),
        const SizedBox(height: Space.md),
        const EarningsOverview(),
        const SizedBox(height: Space.md),
        QuickActionsCard(
          actions: [
            QuickAction(
              icon: Icons.event_note_rounded,
              label: l10n.tabConsultationsShort,
              onTap: () {
                ref
                    .read(lawyerConsultationsTabProvider.notifier)
                    .select(LawyerConsultationTab.requests);
                context.go(Routes.lawyerConsultations);
              },
            ),
            QuickAction(
              icon: Icons.design_services_outlined,
              label: l10n.lawyerServices,
              onTap: () => context.push(Routes.lawyerServices),
            ),
            QuickAction(
              icon: Icons.calendar_month_outlined,
              label: l10n.lawyerSchedule,
              onTap: () => context.push(Routes.lawyerSchedule),
            ),
            QuickAction(
              icon: Icons.chat_bubble_outline_rounded,
              label: l10n.tabMessages,
              onTap: () => context.go(Routes.lawyerMessages),
            ),
            QuickAction(
              key: const Key('lawyerHome.assistant'),
              icon: Icons.auto_awesome,
              label: l10n.tabAssistantShort,
              onTap: () => context.push(Routes.lawyerAssistant),
            ),
          ],
        ),
      ],
    );
  }
}
