import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_query.dart';
import '../../router/app_router.dart';
import '../../state/auth_state.dart';
import '../../state/lawyer_state.dart';
import '../../widgets/async_states.dart';
import '../../widgets/brand_mark.dart';
import '../../widgets/lawyer/lawyer_card.dart';

// The client home page, as the web's: the three ways in (consult now, book,
// ask the AI), then the best-rated lawyers by practice area.
class ClientHomeScreen extends ConsumerStatefulWidget {
  const ClientHomeScreen({super.key});

  @override
  ConsumerState<ClientHomeScreen> createState() => _ClientHomeScreenState();
}

class _ClientHomeScreenState extends ConsumerState<ClientHomeScreen> {
  // Practice area slug of the lawyer list; null = every area.
  String? _area;

  // Opens the Lawyers tab on this search.
  void _openSearch(LawyerQuery query) {
    ref.read(lawyerSearchProvider.notifier).search(query);
    context.go(Routes.lawyers);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final auth = ref.watch(authControllerProvider);
    final areas = ref.watch(practiceAreasProvider);
    final lawyers = ref.watch(topLawyersProvider(_area));

    return Scaffold(
      appBar: AppBar(title: const BrandMark(), centerTitle: false),
      body: RefreshIndicator(
        onRefresh: () async {
          ref.invalidate(practiceAreasProvider);
          return ref.refresh(topLawyersProvider(_area).future).then((_) {});
        },
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
          children: [
            if (auth is SignedIn) ...[
              Text(
                l10n.homeGreeting(auth.user.name),
                key: const Key('home.greeting'),
                style: theme.textTheme.titleMedium,
              ),
              const SizedBox(height: 12),
            ],
            _Hero(signedIn: auth is SignedIn),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: _EntryCard(
                    key: const Key('home.instant'),
                    icon: Icons.bolt,
                    title: l10n.homeInstantTitle,
                    subtitle: l10n.homeInstantBody,
                    onTap: () =>
                        _openSearch(const LawyerQuery(availableNow: true)),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: _EntryCard(
                    key: const Key('home.book'),
                    icon: Icons.event_available,
                    title: l10n.homeBookTitle,
                    subtitle: l10n.homeBookBody,
                    onTap: () => _openSearch(const LawyerQuery()),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            _EntryCard(
              key: const Key('home.assistant'),
              icon: Icons.auto_awesome,
              title: l10n.homeAiTitle,
              subtitle: l10n.homeAiBody,
              onTap: () => context.go(Routes.assistant),
            ),
            const SizedBox(height: 28),
            SectionTitle(
              l10n.homeLawyersTitle,
              trailing: TextButton(
                onPressed: () => _openSearch(LawyerQuery(practiceArea: _area)),
                child: Text(l10n.seeAll),
              ),
            ),
            const SizedBox(height: 8),
            SizedBox(
              height: 40,
              child: ListView(
                scrollDirection: Axis.horizontal,
                children: [
                  _AreaChoice(
                    label: l10n.allAreas,
                    selected: _area == null,
                    onSelected: () => setState(() => _area = null),
                  ),
                  for (final area in areas.value ?? const [])
                    _AreaChoice(
                      label: area.label(l10n.localeName),
                      selected: _area == area.slug,
                      onSelected: () => setState(() => _area = area.slug),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 12),
            ...lawyers.when(
              data: (items) => items.isEmpty
                  ? [EmptyState(message: l10n.lawyersEmptyArea)]
                  : [
                      for (final lawyer in items) ...[
                        LawyerCard(lawyer: lawyer),
                        const SizedBox(height: 10),
                      ],
                    ],
              error: (error, _) => [
                LoadError(
                  error: error,
                  message: l10n.lawyersError,
                  onRetry: () => ref.invalidate(topLawyersProvider(_area)),
                ),
              ],
              loading: () => const [
                Padding(
                  padding: EdgeInsets.all(32),
                  child: Center(child: CircularProgressIndicator()),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _Hero extends StatelessWidget {
  const _Hero({required this.signedIn});

  final bool signedIn;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final onHero = theme.colorScheme.onPrimaryContainer;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: theme.colorScheme.primaryContainer,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            l10n.homeGuestTitle,
            style: theme.textTheme.titleLarge?.copyWith(
              color: onHero,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          Text(
            signedIn ? l10n.homeHeroBody : l10n.homeGuestBody,
            style: TextStyle(color: onHero),
          ),
          if (!signedIn) ...[
            const SizedBox(height: 16),
            FilledButton(
              key: const Key('home.signIn'),
              onPressed: () => context.push(Routes.login),
              child: Text(l10n.signIn),
            ),
          ],
        ],
      ),
    );
  }
}

class _EntryCard extends StatelessWidget {
  const _EntryCard({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Card.outlined(
      margin: EdgeInsets.zero,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(
                  color: theme.colorScheme.primary.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, color: theme.colorScheme.primary, size: 22),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: theme.textTheme.titleSmall?.copyWith(
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      subtitle,
                      style: theme.textTheme.bodySmall?.copyWith(
                        color: theme.colorScheme.onSurfaceVariant,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AreaChoice extends StatelessWidget {
  const _AreaChoice({
    required this.label,
    required this.selected,
    required this.onSelected,
  });

  final String label;
  final bool selected;
  final VoidCallback onSelected;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(right: 8),
    child: ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => onSelected(),
    ),
  );
}
