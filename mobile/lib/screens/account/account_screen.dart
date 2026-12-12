import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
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
import '../../widgets/ui/dialogs.dart';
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
    final signIn =
        ref.watch(signInMethodsProvider).value ?? SignInMethods.passwordOnly;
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
            key: const Key('account.vouchers'),
            icon: Icons.confirmation_number_outlined,
            title: l10n.voucherWalletTitle,
            onTap: () => context.push(Routes.vouchers),
          ),
          gap,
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
        // An account made through Google has no password to change: the
        // forgot-password mail sets one (keycloak-auth.md).
        if (signIn.password)
          MenuTile(
            icon: Icons.lock_outline_rounded,
            title: l10n.changePassword,
            onTap: () => context.push(Routes.changePassword),
          )
        else
          MenuTile(
            key: const Key('account.setPassword'),
            icon: Icons.lock_reset_rounded,
            title: l10n.setPassword,
            subtitle: l10n.setPasswordHint,
            onTap: () => _setPassword(context, ref, user.email),
          ),
        gap,
        // Google is for client accounts only.
        if (user.role == UserRole.user) ...[
          MenuTile(
            key: const Key('account.google'),
            icon: Icons.link_rounded,
            title: l10n.googleSectionTitle,
            subtitle: signIn.google ? l10n.googleLinked : l10n.googleNotLinked,
            subtitleColor: signIn.google ? p.success : null,
            onTap: () => _google(context, ref, signIn),
          ),
          gap,
        ],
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

  // Mails the forgot-password link to the account's own address.
  Future<void> _setPassword(
    BuildContext context,
    WidgetRef ref,
    String email,
  ) async {
    final l10n = AppLocalizations.of(context);
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.setPassword,
      message: l10n.setPasswordBody(email),
      confirmLabel: l10n.setPasswordSend,
      cancelLabel: l10n.cancel,
    );
    if (!confirmed || !context.mounted) return;
    try {
      final message = await ref.read(authServiceProvider).forgotPassword(email);
      if (context.mounted) showToast(context, message);
    } on ApiException catch (error) {
      if (context.mounted) {
        showToast(context, error.message ?? l10n.connectionError);
      }
    }
  }

  // Linked: unlink after a confirmation, only with a password to fall back
  // on. Not linked: how to link (signing in with Google on the sign-in
  // screen, then the password once).
  Future<void> _google(
    BuildContext context,
    WidgetRef ref,
    SignInMethods signIn,
  ) async {
    final l10n = AppLocalizations.of(context);
    if (!signIn.google || !signIn.password) {
      await showInfoDialog(
        context,
        title: l10n.googleSectionTitle,
        message: signIn.google
            ? l10n.googleUnlinkNeedsPassword
            : l10n.googleNotLinkedBody,
        closeLabel: l10n.dialogClose,
      );
      return;
    }
    final confirmed = await showConfirmDialog(
      context,
      title: '${l10n.googleUnlink}?',
      message: l10n.googleUnlinkConfirmBody,
      confirmLabel: l10n.googleUnlinkConfirm,
      cancelLabel: l10n.cancel,
      destructive: true,
    );
    if (!confirmed || !context.mounted) return;
    try {
      final message = await ref.read(accountServiceProvider).unlinkGoogle();
      ref.invalidate(signInMethodsProvider);
      if (context.mounted) showToast(context, message);
    } on ApiException catch (error) {
      if (context.mounted) {
        showToast(context, error.message ?? l10n.connectionError);
      }
    }
  }
}
