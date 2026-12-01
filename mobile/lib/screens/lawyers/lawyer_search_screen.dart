import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/lawyer_labels.dart';
import '../../models/lawyer_query.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/lawyers/lawyer_filter_sheet.dart';
import '../../widgets/lawyers/lawyer_results.dart';
import '../../widgets/lawyers/sort_sheet.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/app_chip.dart';
import '../../widgets/ui/app_search_bar.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/layout/tab_reselect.dart';

// The web's /lawyers: search by name, quick chips and full filters, sort,
// and the list loads more as it scrolls.
class LawyerSearchScreen extends ConsumerStatefulWidget {
  const LawyerSearchScreen({super.key});

  @override
  ConsumerState<LawyerSearchScreen> createState() => _LawyerSearchScreenState();
}

class _LawyerSearchScreenState extends ConsumerState<LawyerSearchScreen> {
  final _search = TextEditingController();
  final _scroll = ScrollController();
  final _refreshKey = GlobalKey<RefreshIndicatorState>();
  Timer? _debounce;

  LawyerSearchController get _controller =>
      ref.read(lawyerSearchProvider.notifier);
  LawyerQuery get _query => ref.read(lawyerSearchProvider).query;

  @override
  void initState() {
    super.initState();
    _search.text = _query.search ?? '';
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 400) _controller.loadMore();
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    _scroll.dispose();
    super.dispose();
  }

  void _onSearchChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(
      const Duration(milliseconds: 400),
      () => _controller.search(_query.copyWith(search: () => text)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(lawyerSearchProvider);
    final areas = ref.watch(practiceAreasProvider).value ?? const [];
    final query = state.query;
    // Another screen (home, the AI assistant) started this search.
    ref.listen(lawyerSearchProvider.select((s) => s.query.search), (_, next) {
      if ((next ?? '') != _search.text) _search.text = next ?? '';
    });

    return TabReselectListener(
      controller: _scroll,
      refreshKey: _refreshKey,
      onReload: _controller.refresh,
      child: ListPageScaffold(
        title: l10n.lawyerSearchTitle,
        actions: [
          CircleIconButton(
            key: const Key('lawyers.sort'),
            icon: Icons.swap_vert_rounded,
            tooltip: l10n.sortBy,
            onPressed: () async {
              final sort = await SortSheet.show(context, query.sort);
              if (sort != null) _controller.search(query.copyWith(sort: sort));
            },
          ),
          CircleIconButton(
            key: const Key('lawyers.filters'),
            icon: Icons.tune_rounded,
            tooltip: l10n.filters,
            badge: query.filterCount,
            onPressed: () async {
              final next = await LawyerFilterSheet.show(context, query);
              if (next != null) _controller.search(next);
            },
          ),
        ],
        search: AppSearchBar(
          fieldKey: const Key('lawyers.search'),
          controller: _search,
          hint: l10n.lawyerSearchPlaceholder,
          onChanged: _onSearchChanged,
        ),
        filters: ChipRow(
          children: [
            AppChip(
              key: const Key('lawyers.chip.now'),
              icon: Icons.bolt_rounded,
              label: l10n.statusAvailableNow,
              selected: query.availableNow,
              onTap: () => _controller.search(
                query.copyWith(availableNow: !query.availableNow),
              ),
            ),
            for (final area in areas)
              AppChip(
                label: area.label(l10n.localeName),
                selected: query.practiceArea == area.slug,
                onTap: () => _controller.search(
                  query.copyWith(
                    practiceArea: () =>
                        query.practiceArea == area.slug ? null : area.slug,
                  ),
                ),
              ),
          ],
        ),
        body: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (!state.loading)
              Padding(
                padding: const EdgeInsets.fromLTRB(
                  Space.page,
                  0,
                  Space.page,
                  Space.xs,
                ),
                child: Text(
                  '${l10n.lawyerResultCount(state.total)} · ${l10n.sortLabel(query.sort)}',
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
            Expanded(
              child: LawyerResults(
                state: state,
                controller: _scroll,
                onRetry: _controller.refresh,
                onLoadMore: _controller.loadMore,
                onRefresh: _controller.refresh,
                onClearFilters: () => _controller.search(query.clearFilters()),
                refreshKey: _refreshKey,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
