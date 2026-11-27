import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../router/routes.dart';
import '../../state/lawyer_area_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/consultation/consultation_tile.dart';
import '../../widgets/lawyer/available_now_card.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/app_chip.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/layout/tab_reselect.dart';

// The lawyer's "Lịch hẹn" tab (mobile-app.md §8.3, step 8a), the web's
// /lawyer/consultations: the "ready for an instant consultation" switch,
// then requests to answer (the one expiring first on top), what's coming,
// and the history, more as it scrolls.
class LawyerConsultationsScreen extends ConsumerStatefulWidget {
  const LawyerConsultationsScreen({super.key});

  @override
  ConsumerState<LawyerConsultationsScreen> createState() =>
      _LawyerConsultationsScreenState();
}

class _LawyerConsultationsScreenState
    extends ConsumerState<LawyerConsultationsScreen> {
  final _scroll = ScrollController();
  final _refreshKey = GlobalKey<RefreshIndicatorState>();

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        final tab = ref.read(lawyerConsultationsTabProvider);
        ref.read(lawyerConsultationsProvider(tab).notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final tab = ref.watch(lawyerConsultationsTabProvider);
    return TabReselectListener(
      controller: _scroll,
      refreshKey: _refreshKey,
      child: ListPageScaffold(
        title: l10n.lawyerConsultationsTitle,
        filters: ChipRow(
          children: [
            for (final (value, label) in [
              (
                LawyerConsultationTab.requests,
                l10n.lawyerConsultationsTabRequests,
              ),
              (LawyerConsultationTab.upcoming, l10n.consultationsTabUpcoming),
              (
                LawyerConsultationTab.inProgress,
                l10n.consultationsTabInProgress,
              ),
              (
                LawyerConsultationTab.awaitingSummary,
                l10n.lawyerConsultationsTabAwaitingSummary,
              ),
              (LawyerConsultationTab.past, l10n.consultationsTabPast),
            ])
              AppChip(
                key: Key('lawyerConsultations.tab.${value.value}'),
                label: label,
                selected: tab == value,
                onTap: () => ref
                    .read(lawyerConsultationsTabProvider.notifier)
                    .select(value),
              ),
          ],
        ),
        body: _list(context, tab),
      ),
    );
  }

  Widget _list(BuildContext context, LawyerConsultationTab tab) {
    final l10n = AppLocalizations.of(context);
    final list = ref.watch(lawyerConsultationsProvider(tab));
    final controller = ref.read(lawyerConsultationsProvider(tab).notifier);
    Future<void> refresh() async {
      ref.invalidate(availableNowProvider);
      await controller.refresh();
    }

    if (list.items.isEmpty && list.loading) return const LoadingView();
    if (list.items.isEmpty && list.error != null) {
      return ErrorState(
        error: list.error,
        fallback: l10n.consultationsLoadError,
        onRetry: controller.refresh,
      );
    }
    const header = Padding(
      padding: EdgeInsets.only(bottom: Space.md),
      child: AvailableNowCard(),
    );
    return RefreshIndicator(
      key: _refreshKey,
      onRefresh: refresh,
      child: ListView.separated(
        key: const Key('lawyerConsultations.list'),
        controller: _scroll,
        // Short content still pulls to refresh.
        physics: const AlwaysScrollableScrollPhysics(),
        padding: listPadding(context),
        itemCount: list.items.isEmpty
            ? 2
            : list.items.length + 1 + (list.loading ? 1 : 0),
        separatorBuilder: (_, index) =>
            SizedBox(height: index == 0 ? 0 : Space.sm),
        itemBuilder: (context, index) {
          if (index == 0) return header;
          if (list.items.isEmpty) {
            return EmptyState(
              icon: Icons.event_note_outlined,
              title: switch (tab) {
                LawyerConsultationTab.requests =>
                  l10n.lawyerConsultationsEmptyRequests,
                LawyerConsultationTab.upcoming =>
                  l10n.lawyerConsultationsEmptyUpcoming,
                LawyerConsultationTab.inProgress =>
                  l10n.lawyerConsultationsEmptyInProgress,
                LawyerConsultationTab.awaitingSummary =>
                  l10n.lawyerConsultationsEmptyAwaitingSummary,
                LawyerConsultationTab.past => l10n.lawyerConsultationsEmptyPast,
              },
            );
          }
          if (index > list.items.length) {
            return const LoadingView(compact: true);
          }
          final item = list.items[index - 1];
          return ConsultationTile.lawyer(
            consultation: item,
            onTap: () => context.push(Routes.lawyerConsultation(item.slug)),
          );
        },
      ),
    );
  }
}
