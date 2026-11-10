import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_query.dart';
import '../../state/lawyer_state.dart';
import '../../utils/format.dart';

// The filters of the lawyer search; "Apply" pops the new query.
class LawyerFilterSheet extends ConsumerStatefulWidget {
  const LawyerFilterSheet({super.key, required this.initial});

  final LawyerQuery initial;

  @override
  ConsumerState<LawyerFilterSheet> createState() => _LawyerFilterSheetState();
}

class _LawyerFilterSheetState extends ConsumerState<LawyerFilterSheet> {
  late LawyerQuery _query = widget.initial;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final areas = ref.watch(practiceAreasProvider).value ?? const [];
    final provinces = ref.watch(provincesProvider).value ?? const [];
    final language = l10n.localeName;

    Widget label(String text) => Padding(
      padding: const EdgeInsets.only(top: 18, bottom: 8),
      child: Text(
        text,
        style: theme.textTheme.titleSmall?.copyWith(
          fontWeight: FontWeight.w700,
        ),
      ),
    );

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Flexible(
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
            children: [
              Text(l10n.filters, style: theme.textTheme.titleLarge),
              SwitchListTile(
                key: const Key('filters.availableNow'),
                contentPadding: EdgeInsets.zero,
                title: Text(l10n.statusAvailableNow),
                value: _query.availableNow,
                onChanged: (value) => setState(
                  () => _query = _query.copyWith(availableNow: value),
                ),
              ),
              label(l10n.filterArea),
              DropdownButtonFormField<String?>(
                key: const Key('filters.area'),
                initialValue: _query.practiceArea,
                isExpanded: true,
                items: [
                  DropdownMenuItem(value: null, child: Text(l10n.allAreas)),
                  for (final area in areas)
                    DropdownMenuItem(
                      value: area.slug,
                      child: Text(area.label(language)),
                    ),
                ],
                onChanged: (slug) => setState(
                  () => _query = _query.copyWith(practiceArea: () => slug),
                ),
              ),
              label(l10n.filterProvince),
              DropdownButtonFormField<String?>(
                key: const Key('filters.province'),
                initialValue: _query.province,
                isExpanded: true,
                items: [
                  DropdownMenuItem(value: null, child: Text(l10n.allProvinces)),
                  for (final province in provinces)
                    DropdownMenuItem(
                      value: province.name,
                      child: Text('${province.name} (${province.count})'),
                    ),
                ],
                onChanged: (province) => setState(
                  () => _query = _query.copyWith(province: () => province),
                ),
              ),
              label(l10n.filterPrice),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final range in PriceRange.values)
                    ChoiceChip(
                      label: Text(_priceLabel(l10n, range)),
                      selected: _query.price == range,
                      onSelected: (selected) => setState(
                        () => _query = _query.copyWith(
                          price: () => selected ? range : null,
                        ),
                      ),
                    ),
                ],
              ),
              label(l10n.filterRating),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final rating in ratingFilters)
                    ChoiceChip(
                      label: Text(
                        l10n.ratingAtLeast(formatRating(rating, language)),
                      ),
                      selected: _query.minRating == rating,
                      onSelected: (selected) => setState(
                        () => _query = _query.copyWith(
                          minRating: () => selected ? rating : null,
                        ),
                      ),
                    ),
                ],
              ),
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
            child: Row(
              children: [
                Expanded(
                  child: OutlinedButton(
                    onPressed: () =>
                        setState(() => _query = _query.clearFilters()),
                    child: Text(l10n.clearFilters),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: FilledButton(
                    key: const Key('filters.apply'),
                    onPressed: () => Navigator.pop(context, _query),
                    child: Text(l10n.applyFilters),
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  String _priceLabel(AppLocalizations l10n, PriceRange range) {
    String vnd(int amount) => formatVnd(amount, l10n.localeName);
    return switch ((range.min, range.max)) {
      (null, final int max) => l10n.priceUnder(vnd(max)),
      (final int min, null) => l10n.priceOver(vnd(min)),
      (final int min, final int max) => l10n.priceBetween(vnd(min), vnd(max)),
      _ => '',
    };
  }
}

extension LawyerSortLabel on AppLocalizations {
  String sortLabel(LawyerSort sort) => switch (sort) {
    LawyerSort.rating => sortRating,
    LawyerSort.reviews => sortReviews,
    LawyerSort.experience => sortExperience,
    LawyerSort.priceAsc => sortPriceAsc,
    LawyerSort.priceDesc => sortPriceDesc,
  };
}
