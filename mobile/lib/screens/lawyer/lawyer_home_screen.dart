import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../widgets/home/quick_actions_card.dart';
import '../../widgets/lawyer/verification_banner.dart';
import '../../widgets/layout/hero_scaffold.dart';
import '../../widgets/layout/hero_top_bar.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/stat_card.dart';

// The lawyer's overview (mobile-app.md §8.3): profile review status, wallet
// and notifications, shortcuts to the lawyer tabs. Instant-consultation
// switch, to-dos and earnings come in step 8.
class LawyerHomeScreen extends ConsumerWidget {
  const LawyerHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final auth = ref.watch(authControllerProvider);
    final name = auth is SignedIn ? auth.user.name : '';
    final overview = ref.watch(myLawyerOverviewProvider).value;
    final wallet = ref.watch(walletSummaryProvider).value;
    final unread = ref.watch(unreadNotificationsProvider).value ?? 0;
    void soon() => showToast(context, l10n.comingSoon);

    return HeroScaffold(
      gradientHeight: 300,
      onRefresh: () async {
        ref.invalidate(myLawyerOverviewProvider);
        ref.invalidate(walletSummaryProvider);
        ref.invalidate(unreadNotificationsProvider);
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
          VerificationBanner(overview: overview, onTap: soon),
          const SizedBox(height: Space.md),
        ],
        Row(
          children: [
            Expanded(
              child: StatCard(
                icon: Icons.account_balance_wallet_rounded,
                label: l10n.walletBalance,
                value: wallet == null
                    ? '—'
                    : formatVnd(wallet.balance, l10n.localeName),
                onTap: () => context.go(Routes.lawyerEarnings),
              ),
            ),
            const SizedBox(width: Space.sm),
            Expanded(
              child: StatCard(
                icon: Icons.notifications_rounded,
                label: l10n.notifications,
                value: '$unread',
                color: p.warning,
                onTap: () => context.push(Routes.notifications),
              ),
            ),
          ],
        ),
        const SizedBox(height: Space.md),
        QuickActionsCard(
          actions: [
            QuickAction(
              icon: Icons.event_note_rounded,
              label: l10n.tabConsultationsShort,
              onTap: () => context.go(Routes.lawyerConsultations),
            ),
            QuickAction(
              icon: Icons.design_services_outlined,
              label: l10n.lawyerServices,
              onTap: soon,
            ),
            QuickAction(
              icon: Icons.calendar_month_outlined,
              label: l10n.lawyerSchedule,
              onTap: soon,
            ),
            QuickAction(
              icon: Icons.chat_bubble_outline_rounded,
              label: l10n.tabMessages,
              onTap: () => context.go(Routes.lawyerMessages),
            ),
          ],
        ),
      ],
    );
  }
}
