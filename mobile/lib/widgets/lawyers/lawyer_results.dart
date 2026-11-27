import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/lawyer_state.dart';
import '../../theme/tokens/dimens.dart';
import '../layout/list_page_scaffold.dart';
import '../ui/app_button.dart';
import '../ui/state_views.dart';
import 'lawyer_card.dart';

// The lawyer search's list: loading, error, empty, then the cards with a
// spinner or a retry at the end while more pages load.
class LawyerResults extends StatelessWidget {
  const LawyerResults({
    super.key,
    required this.state,
    required this.controller,
    required this.onRetry,
    required this.onLoadMore,
    required this.onRefresh,
    required this.onClearFilters,
    this.refreshKey,
  });

  final LawyerSearchState state;
  final ScrollController controller;
  final VoidCallback onRetry;
  final VoidCallback onLoadMore;
  final Future<void> Function() onRefresh;
  final VoidCallback onClearFilters;
  // For TabReselectListener to show the spinner.
  final GlobalKey<RefreshIndicatorState>? refreshKey;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    if (state.loading) return const LoadingView();
    if (state.items.isEmpty && state.error != null) {
      return ErrorState(
        error: state.error,
        fallback: l10n.lawyersError,
        onRetry: onRetry,
      );
    }
    if (state.items.isEmpty) {
      return EmptyState(
        icon: Icons.person_search_outlined,
        title: l10n.lawyersEmpty,
        message: l10n.lawyersEmptyHint,
        action: state.query.filterCount > 0
            ? AppButton(
                label: l10n.clearFilters,
                variant: AppButtonVariant.outline,
                expand: false,
                compact: true,
                onPressed: onClearFilters,
              )
            : null,
      );
    }
    return RefreshIndicator(
      key: refreshKey,
      onRefresh: onRefresh,
      child: ListView.separated(
        controller: controller,
        padding: listPadding(context),
        itemCount: state.items.length + 1,
        separatorBuilder: (_, _) => const SizedBox(height: Space.sm),
        itemBuilder: (context, index) {
          if (index < state.items.length) {
            return LawyerCard(lawyer: state.items[index]);
          }
          if (state.loadingMore) return const LoadingView(compact: true);
          if (state.error != null) {
            return Center(
              child: AppButton(
                label: l10n.retry,
                icon: Icons.refresh_rounded,
                variant: AppButtonVariant.ghost,
                expand: false,
                onPressed: onLoadMore,
              ),
            );
          }
          return const SizedBox.shrink();
        },
      ),
    );
  }
}
