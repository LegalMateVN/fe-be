import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/lawyer_labels.dart';
import '../../models/lawyer_query.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_chip.dart';

// The filters of the lawyer search, in a bottom sheet; "Apply" pops the new
// query.
class LawyerFilterSheet extends ConsumerStatefulWidget {
  const LawyerFilterSheet({super.key, required this.initial});

  final LawyerQuery initial;

  static Future<LawyerQuery?> show(BuildContext context, LawyerQuery query) =>
      showModalBottomSheet<LawyerQuery>(
        context: context,
        // Over the floating tab bar, not under it.
        useRootNavigator: true,
        isScrollControlled: true,
        useSafeArea: true,
        builder: (_) => LawyerFilterSheet(initial: query),
      );

  @override
  ConsumerState<LawyerFilterSheet> createState() => _LawyerFilterSheetState();
}

class _LawyerFilterSheetState extends ConsumerState<LawyerFilterSheet> {
  late LawyerQuery _query = widget.initial;

  void _set(LawyerQuery query) => setState(() => _query = query);

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final areas = ref.watch(practiceAreasProvider).value ?? const [];
    final provinces = ref.watch(provincesProvider).value ?? const [];
    final language = l10n.localeName;

    Widget section(String title, Widget child) => Padding(
      padding: const EdgeInsets.only(top: Space.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: theme.textTheme.titleSmall),
          const SizedBox(height: Space.sm),
          child,
        ],
      ),
    );

    Widget chips(List<Widget> children) =>
        Wrap(spacing: Space.xs, runSpacing: Space.xs, children: children);

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: ListView(
            key: const Key('filters.list'),
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(
              Space.page,
              0,
              Space.page,
              Space.md,
            ),
            children: [
              Text(l10n.filters, style: theme.textTheme.headlineSmall),
              const SizedBox(height: Space.xs),
              _SwitchRow(
                key: const Key('filters.availableNow'),
                label: l10n.statusAvailableNow,
                value: _query.availableNow,
                onChanged: (v) => _set(_query.copyWith(availableNow: v)),
              ),
              section(
                l10n.filterArea,
                chips([
                  AppChip(
                    label: l10n.allAreas,
                    selected: _query.practiceArea == null,
                    onTap: () =>
                        _set(_query.copyWith(practiceArea: () => null)),
                  ),
                  for (final area in areas)
                    AppChip(
                      label: area.label(language),
                      selected: _query.practiceArea == area.slug,
                      onTap: () =>
                          _set(_query.copyWith(practiceArea: () => area.slug)),
                    ),
                ]),
              ),
              section(
                l10n.filterProvince,
                chips([
                  AppChip(
                    label: l10n.allProvinces,
                    selected: _query.province == null,
                    onTap: () => _set(_query.copyWith(province: () => null)),
                  ),
                  for (final province in provinces)
                    AppChip(
                      label: province.name,
                      selected: _query.province == province.name,
                      onTap: () =>
                          _set(_query.copyWith(province: () => province.name)),
                    ),
                ]),
              ),
              section(
                l10n.filterPrice,
                chips([
                  for (final range in PriceRange.values)
                    AppChip(
                      label: l10n.priceLabel(range),
                      selected: _query.price == range,
                      onTap: () => _set(
                        _query.copyWith(
                          price: () => _query.price == range ? null : range,
                        ),
                      ),
                    ),
                ]),
              ),
              section(
                l10n.filterRating,
                chips([
                  for (final rating in ratingFilters)
                    AppChip(
                      icon: Icons.star_rounded,
                      label: l10n.ratingAtLeast(formatRating(rating, language)),
                      selected: _query.minRating == rating,
                      onTap: () => _set(
                        _query.copyWith(
                          minRating: () =>
                              _query.minRating == rating ? null : rating,
                        ),
                      ),
                    ),
                ]),
              ),
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(
              Space.page,
              Space.xs,
              Space.page,
              Space.sm,
            ),
            child: Row(
              children: [
                Expanded(
                  child: AppButton(
                    label: l10n.clearFilters,
                    variant: AppButtonVariant.outline,
                    onPressed: () => _set(_query.clearFilters()),
                  ),
                ),
                const SizedBox(width: Space.sm),
                Expanded(
                  child: AppButton(
                    key: const Key('filters.apply'),
                    label: l10n.applyFilters,
                    onPressed: () => Navigator.pop(context, _query),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _SwitchRow extends StatelessWidget {
  const _SwitchRow({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String label;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) => Row(
    children: [
      Icon(Icons.bolt_rounded, color: context.palette.success),
      const SizedBox(width: Space.xs),
      Expanded(
        child: Text(label, style: Theme.of(context).textTheme.titleSmall),
      ),
      Switch(value: value, onChanged: onChanged),
    ],
  );
}
