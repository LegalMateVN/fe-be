import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../lawyers/lawyer_card.dart';
import '../ui/app_chip.dart';
import '../ui/section_header.dart';
import '../ui/state_views.dart';

// "Top-rated lawyers" by practice area, with "See all".
class TopLawyersSection extends ConsumerWidget {
  const TopLawyersSection({
    super.key,
    required this.area,
    required this.onAreaChanged,
    required this.onSeeAll,
  });

  // Practice area slug; null = every area.
  final String? area;
  final ValueChanged<String?> onAreaChanged;
  final VoidCallback onSeeAll;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final areas = ref.watch(practiceAreasProvider).value ?? const [];
    final lawyers = ref.watch(topLawyersProvider(area));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SectionHeader(
          title: l10n.homeLawyersTitle,
          actionLabel: l10n.seeAll,
          onAction: onSeeAll,
        ),
        const SizedBox(height: Space.xs),
        // Bleeds to the screen edges like Tammi's chip rows.
        LayoutBuilder(
          builder: (context, constraints) => SizedBox(
            height: 44,
            child: OverflowBox(
              maxWidth: constraints.maxWidth + 2 * Space.page,
              child: ChipRow(
                children: [
                  AppChip(
                    label: l10n.allAreas,
                    selected: area == null,
                    onTap: () => onAreaChanged(null),
                  ),
                  for (final a in areas)
                    AppChip(
                      key: Key('home.area.${a.slug}'),
                      label: a.label(l10n.localeName),
                      selected: area == a.slug,
                      onTap: () => onAreaChanged(a.slug),
                    ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: Space.sm),
        ...lawyers.when(
          data: (items) => items.isEmpty
              ? [
                  EmptyState(
                    compact: true,
                    icon: Icons.person_search_outlined,
                    title: l10n.lawyersEmptyArea,
                  ),
                ]
              : [
                  for (final lawyer in items) ...[
                    LawyerCard(lawyer: lawyer),
                    const SizedBox(height: Space.sm),
                  ],
                ],
          error: (error, _) => [
            ErrorState(
              compact: true,
              error: error,
              fallback: l10n.lawyersError,
              onRetry: () => ref.invalidate(topLawyersProvider(area)),
            ),
          ],
          loading: () => const [LoadingView(compact: true)],
        ),
      ],
    );
  }
}
