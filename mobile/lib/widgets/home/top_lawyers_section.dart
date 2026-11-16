import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../lawyers/lawyer_card.dart';
import '../ui/app_chip.dart';
import '../ui/section_header.dart';
import '../ui/state_views.dart';

// "Top-rated lawyers" by practice area, with "See all". The list is always
// fetched fresh, but never leaves a gap: an area seen before shows its last
// list at once while the new one loads in the background; a new area keeps
// the current list on screen, dimmed. So the page neither jumps nor flashes
// a spinner, and height changes are animated.
class TopLawyersSection extends ConsumerStatefulWidget {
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
  ConsumerState<TopLawyersSection> createState() => _TopLawyersSectionState();
}

class _TopLawyersSectionState extends ConsumerState<TopLawyersSection> {
  // The last list loaded for each area (null key = every area).
  final _byArea = <String?, List<LawyerSummary>>{};
  // The last list shown, for any area.
  List<LawyerSummary>? _shown;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final area = widget.area;
    final onAreaChanged = widget.onAreaChanged;
    final onSeeAll = widget.onSeeAll;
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
        AnimatedSize(
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOut,
          alignment: Alignment.topCenter,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: lawyers.when(
              data: (items) {
                _shown = _byArea[area] = items;
                return _list(items, l10n);
              },
              error: (error, _) => [
                ErrorState(
                  compact: true,
                  error: error,
                  fallback: l10n.lawyersError,
                  onRetry: () => ref.invalidate(topLawyersProvider(area)),
                ),
              ],
              loading: () => _byArea[area] != null
                  ? _list(_byArea[area]!, l10n)
                  : _shown == null
                  ? const [LoadingView(compact: true)]
                  : [
                      Opacity(
                        opacity: 0.5,
                        child: IgnorePointer(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: _list(_shown!, l10n),
                          ),
                        ),
                      ),
                    ],
            ),
          ),
        ),
      ],
    );
  }

  List<Widget> _list(List<LawyerSummary> items, AppLocalizations l10n) =>
      items.isEmpty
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
        ];
}
