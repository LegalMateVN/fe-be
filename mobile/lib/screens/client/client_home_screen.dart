import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_query.dart';
import '../../router/routes.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../state/lawyer_state.dart';
import '../../state/messaging_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/home/all_services_sheet.dart';
import '../../widgets/home/arc_service_carousel.dart';
import '../../widgets/home/home_promo_card.dart';
import '../../widgets/home/home_top_bar.dart';
import '../../widgets/home/quick_actions_card.dart';
import '../../widgets/home/top_lawyers_section.dart';
import '../../widgets/layout/hero_scaffold.dart';

// The client home page, laid out like Tammi's: top bar on the red, the
// promise card with shortcuts, the services on a curve, then top-rated
// lawyers.
class ClientHomeScreen extends ConsumerStatefulWidget {
  const ClientHomeScreen({super.key});

  @override
  ConsumerState<ClientHomeScreen> createState() => _ClientHomeScreenState();
}

class _ClientHomeScreenState extends ConsumerState<ClientHomeScreen> {
  String? _area;

  // Opens the Lawyers tab on this search.
  void _openSearch(LawyerQuery query) {
    ref.read(lawyerSearchProvider.notifier).search(query);
    context.go(Routes.lawyers);
  }

  // What the curved carousel and its "See all" sheet offer, in order; the
  // first is in the middle at first. Messages and the wallet need a
  // signed-in user: the router sends guests to sign in.
  List<QuickAction> _services(AppLocalizations l10n) => [
    QuickAction(
      key: const Key('home.service.instant'),
      icon: Icons.bolt_rounded,
      label: l10n.homeInstantTitle,
      onTap: () => _openSearch(const LawyerQuery(availableNow: true)),
    ),
    QuickAction(
      key: const Key('home.service.book'),
      icon: Icons.event_available_rounded,
      label: l10n.homeBookTitle,
      onTap: () => _openSearch(const LawyerQuery()),
    ),
    QuickAction(
      key: const Key('home.service.assistant'),
      icon: Icons.auto_awesome_rounded,
      label: l10n.tabAssistant,
      onTap: () => context.go(Routes.assistant),
    ),
    QuickAction(
      key: const Key('home.service.consultations'),
      icon: Icons.event_note_rounded,
      label: l10n.tabConsultationsShort,
      onTap: () => context.go(Routes.consultations),
    ),
    QuickAction(
      key: const Key('home.service.messages'),
      icon: Icons.forum_rounded,
      label: l10n.tabMessages,
      onTap: () => context.push(Routes.messages),
    ),
    QuickAction(
      key: const Key('home.service.wallet'),
      icon: Icons.account_balance_wallet_rounded,
      label: l10n.walletTitle,
      onTap: () => context.push(Routes.wallet),
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final auth = ref.watch(authControllerProvider);
    final user = auth is SignedIn ? auth.user : null;
    final unread = ref.watch(unreadNotificationsProvider).value ?? 0;
    final unreadMessages = ref.watch(unreadMessagesProvider).value ?? 0;
    final services = _services(l10n);
    void openAll() => AllServicesSheet.show(context, services);

    return HeroScaffold(
      // Tall enough that the carousel's arc sits on the fading red.
      gradientHeight: 540,
      onRefresh: () async {
        ref.invalidate(practiceAreasProvider);
        ref.invalidate(unreadNotificationsProvider);
        await ref.refresh(topLawyersProvider(_area).future).then((_) {});
      },
      children: [
        HomeTopBar(
          userName: user?.name,
          avatarUrl: user?.avatarUrl,
          searchHint: l10n.homeSearchHint,
          unread: unread,
          onSearch: () => _openSearch(const LawyerQuery()),
          onAvatar: () => user == null
              ? context.push(Routes.login)
              : context.go(Routes.account),
          onBell: user == null
              ? null
              : () => context.push(Routes.notifications),
          unreadMessages: unreadMessages,
          onMessages: user == null ? null : () => context.push(Routes.messages),
        ),
        const SizedBox(height: Space.lg),
        if (user != null)
          Padding(
            padding: const EdgeInsets.only(bottom: Space.sm),
            child: Text(
              l10n.homeGreeting(user.name),
              key: const Key('home.greeting'),
              style: Theme.of(context).textTheme.titleLarge
                  ?.copyWith(color: Colors.white),
            ),
          ),
        HomePromoCard(
          title: l10n.homePromoTitle,
          subtitle: user == null ? l10n.homeGuestBody : l10n.homeHeroBody,
          actions: [
            PromoAction(
              l10n.homeInstantTitle,
              () => _openSearch(const LawyerQuery(availableNow: true)),
              key: const Key('home.instant'),
            ),
            PromoAction(
              l10n.homeBookTitle,
              () => _openSearch(const LawyerQuery()),
              key: const Key('home.book'),
            ),
            PromoAction(
              l10n.homeAiTitle,
              () => context.go(Routes.assistant),
              key: const Key('home.assistant'),
            ),
            if (user == null)
              PromoAction(
                l10n.signIn,
                () => context.push(Routes.login),
                key: const Key('home.signIn'),
              ),
          ],
        ),
        const SizedBox(height: Space.md),
        ArcServiceCarousel(actions: services, onSeeAll: openAll),
        const SizedBox(height: Space.md),
        TopLawyersSection(
          area: _area,
          onAreaChanged: (area) => setState(() => _area = area),
          onSeeAll: () => _openSearch(LawyerQuery(practiceArea: _area)),
        ),
      ],
    );
  }
}
