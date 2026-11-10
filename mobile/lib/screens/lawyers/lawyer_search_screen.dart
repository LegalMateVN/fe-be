import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer_query.dart';
import '../../state/lawyer_state.dart';
import '../../widgets/async_states.dart';
import '../../widgets/lawyer/lawyer_card.dart';
import 'lawyer_filter_sheet.dart';

// The web's /lawyers: search by name, filter, sort, and the list loads more
// as it scrolls.
class LawyerSearchScreen extends ConsumerStatefulWidget {
  const LawyerSearchScreen({super.key});

  @override
  ConsumerState<LawyerSearchScreen> createState() => _LawyerSearchScreenState();
}

class _LawyerSearchScreenState extends ConsumerState<LawyerSearchScreen> {
  final _search = TextEditingController();
  final _scroll = ScrollController();
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _search.text = ref.read(lawyerSearchProvider).query.search ?? '';
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 400) {
        ref.read(lawyerSearchProvider.notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    _scroll.dispose();
    super.dispose();
  }

  LawyerSearchController get _controller =>
      ref.read(lawyerSearchProvider.notifier);

  LawyerQuery get _query => ref.read(lawyerSearchProvider).query;

  void _onSearchChanged(String text) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 400), () {
      _controller.search(_query.copyWith(search: () => text));
    });
  }

  Future<void> _openFilters() async {
    final query = await showModalBottomSheet<LawyerQuery>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      useSafeArea: true,
      builder: (_) => LawyerFilterSheet(initial: _query),
    );
    if (query != null) _controller.search(query);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final state = ref.watch(lawyerSearchProvider);
    // Another screen (home, the AI assistant) started this search.
    ref.listen(lawyerSearchProvider.select((s) => s.query.search), (_, next) {
      if ((next ?? '') != _search.text) _search.text = next ?? '';
    });

    final filterCount = state.query.filterCount;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.lawyerSearchTitle)),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 8),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    key: const Key('lawyers.search'),
                    controller: _search,
                    onChanged: _onSearchChanged,
                    textInputAction: TextInputAction.search,
                    decoration: InputDecoration(
                      isDense: true,
                      prefixIcon: const Icon(Icons.search),
                      hintText: l10n.lawyerSearchPlaceholder,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Badge(
                  isLabelVisible: filterCount > 0,
                  label: Text('$filterCount'),
                  child: IconButton.outlined(
                    key: const Key('lawyers.filters'),
                    tooltip: l10n.filters,
                    onPressed: _openFilters,
                    icon: const Icon(Icons.tune),
                  ),
                ),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    state.loading ? '' : l10n.lawyerResultCount(state.total),
                    style: theme.textTheme.bodySmall?.copyWith(
                      color: theme.colorScheme.onSurfaceVariant,
                    ),
                  ),
                ),
                PopupMenuButton<LawyerSort>(
                  key: const Key('lawyers.sort'),
                  initialValue: state.query.sort,
                  onSelected: (sort) =>
                      _controller.search(state.query.copyWith(sort: sort)),
                  itemBuilder: (_) => [
                    for (final sort in LawyerSort.values)
                      PopupMenuItem(
                        value: sort,
                        child: Text(l10n.sortLabel(sort)),
                      ),
                  ],
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 8),
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.sort, size: 18),
                        const SizedBox(width: 4),
                        Text(
                          l10n.sortLabel(state.query.sort),
                          style: theme.textTheme.labelLarge,
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(child: _results(context, state)),
        ],
      ),
    );
  }

  Widget _results(BuildContext context, LawyerSearchState state) {
    final l10n = AppLocalizations.of(context);
    if (state.loading) {
      return const Center(child: CircularProgressIndicator());
    }
    if (state.items.isEmpty && state.error != null) {
      return LoadError(
        error: state.error,
        message: l10n.lawyersError,
        onRetry: _controller.refresh,
      );
    }
    if (state.items.isEmpty) {
      return EmptyState(
        message: l10n.lawyersEmpty,
        action: state.query.filterCount > 0
            ? TextButton(
                onPressed: () => _controller.search(state.query.clearFilters()),
                child: Text(l10n.clearFilters),
              )
            : null,
      );
    }
    return RefreshIndicator(
      onRefresh: _controller.refresh,
      child: ListView.separated(
        controller: _scroll,
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
        itemCount: state.items.length + 1,
        separatorBuilder: (_, _) => const SizedBox(height: 10),
        itemBuilder: (context, index) {
          if (index < state.items.length) {
            return LawyerCard(lawyer: state.items[index]);
          }
          if (state.loadingMore) {
            return const Padding(
              padding: EdgeInsets.all(16),
              child: Center(child: CircularProgressIndicator()),
            );
          }
          if (state.error != null) {
            return Center(
              child: TextButton.icon(
                onPressed: _controller.loadMore,
                icon: const Icon(Icons.refresh),
                label: Text(l10n.retry),
              ),
            );
          }
          return const SizedBox.shrink();
        },
      ),
    );
  }
}
