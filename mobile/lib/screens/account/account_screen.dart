import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../router/routes.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../state/messaging_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../widgets/account/logout_tile.dart';
import '../../widgets/account/profile_card.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/layout/hero_scaffold.dart';
import '../../widgets/layout/hero_top_bar.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/count_badge.dart';
import '../../widgets/ui/menu_tile.dart';
import '../../widgets/ui/stat_card.dart';

// The account tab of both areas, laid out like Tammi's "Hồ sơ cá nhân":
// profile card, two figure cards, then one card per menu entry. Every entry
// of steps 4-10 is here already (mobile-app.md §11.2), so neither
// workstream has to edit this file: their pages replace the placeholders.
class AccountScreen extends ConsumerWidget {
  const AccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final auth = ref.watch(authControllerProvider);
    if (auth is! SignedIn) {
      return ListPageScaffold(
        title: l10n.tabAccount,
        body: SignInPrompt(
          icon: Icons.person_outline_rounded,
          title: l10n.accountSignInTitle,
        ),
      );
    }
    final user = auth.user;
    final p = context.palette;
    final wallet = ref.watch(walletSummaryProvider).value;
    final unread = ref.watch(unreadNotificationsProvider).value;
    final unreadMessages = ref.watch(unreadMessagesProvider).value ?? 0;
    const gap = SizedBox(height: Space.sm);

    return HeroScaffold(
      gradientHeight: 260,
      onRefresh: () async {
        ref.invalidate(walletSummaryProvider);
        ref.invalidate(unreadNotificationsProvider);
        ref.invalidate(myLawyerOverviewProvider);
      },
      children: [
        HeroTopBar(title: l10n.tabAccount),
        const SizedBox(height: Space.md),
        ProfileCard(
          user: user,
          onEdit: () => context.push(Routes.profile),
          actionLabel: user.role == UserRole.user ? l10n.homeAiTitle : null,
          actionIcon: Icons.auto_awesome_rounded,
          onAction: () => context.go(Routes.assistant),
        ),
        const SizedBox(height: Space.md),
        StatCardRow(
          cards: [
            StatCard(
              key: const Key('account.wallet'),
              icon: Icons.account_balance_wallet_rounded,
              label: l10n.walletBalance,
              value: wallet == null
                  ? '—'
                  : formatVnd(wallet.balance, l10n.localeName),
              onTap: () => context.push(Routes.wallet),
            ),
            StatCard(
              icon: Icons.notifications_rounded,
              label: l10n.notifications,
              value: unread == null ? '—' : '$unread',
              color: p.warning,
              onTap: () => context.push(Routes.notifications),
            ),
          ],
        ),
        const SizedBox(height: Space.md),
        if (user.role == UserRole.lawyer) ...[
          MenuTile(
            key: const Key('account.practice'),
            icon: Icons.workspace_premium_outlined,
            title: l10n.lawyerPracticeTitle,
            onTap: () => context.push(Routes.lawyerPractice),
          ),
          gap,
          MenuTile(
            key: const Key('account.services'),
            icon: Icons.design_services_outlined,
            title: l10n.lawyerServicesTitle,
            onTap: () => context.push(Routes.lawyerServices),
          ),
          gap,
          MenuTile(
            key: const Key('account.schedule'),
            icon: Icons.calendar_month_outlined,
            title: l10n.lawyerScheduleTitle,
            onTap: () => context.push(Routes.lawyerSchedule),
          ),
          gap,
        ],
        MenuTile(
          key: const Key('account.walletMenu'),
          icon: Icons.account_balance_wallet_outlined,
          title: l10n.walletTitle,
          onTap: () => context.push(Routes.wallet),
        ),
        gap,
        if (user.role != UserRole.lawyer) ...[
          MenuTile(
            key: const Key('account.messages'),
            icon: Icons.chat_bubble_outline_rounded,
            title: l10n.tabMessages,
            trailing: unreadMessages > 0 ? CountBadge(unreadMessages) : null,
            onTap: () => context.push(Routes.messages),
          ),
          gap,
        ],
        MenuTile(
          icon: Icons.badge_outlined,
          title: l10n.personalInfo,
          subtitle: l10n.emailVerified,
          subtitleColor: p.info,
          onTap: () => context.push(Routes.profile),
        ),
        gap,
        MenuTile(
          icon: Icons.lock_outline_rounded,
          title: l10n.changePassword,
          onTap: () => context.push(Routes.changePassword),
        ),
        gap,
        MenuTile(
          key: const Key('account.legal'),
          icon: Icons.gavel_outlined,
          title: l10n.legalSectionTitle,
          subtitle: l10n.legalSectionHint,
          onTap: () => context.push(Routes.legalDocuments),
        ),
        gap,
        MenuTile(
          key: const Key('account.guide'),
          icon: Icons.menu_book_outlined,
          title: l10n.guideTitle,
          subtitle: l10n.guideMenuHint,
          onTap: () => context.push(Routes.guide),
        ),
        gap,
        MenuTile(
          icon: Icons.settings_outlined,
          title: l10n.settings,
          subtitle: l10n.settingsHint,
          onTap: () => context.push(Routes.settings),
        ),
        gap,
        const LogoutTile(),
        gap,
        MenuTile(
          key: const Key('account.delete'),
          icon: Icons.delete_outline_rounded,
          title: l10n.deleteAccount,
          destructive: true,
          onTap: () => context.push(Routes.deleteAccount),
        ),
      ],
    );
  }
}
