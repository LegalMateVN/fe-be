import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../router/routes.dart';
import '../../state/auth_state.dart';
import '../../state/consultation_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/auth/sign_in_prompt.dart';
import '../../widgets/consultation/consultation_tile.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_chip.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/layout/tab_reselect.dart';

// The client's "Lịch hẹn" tab (mobile-app.md §8.2, step 4b), the web's
// /consultations: what's coming, what's on now, what's over, more as it
// scrolls.
class ConsultationsScreen extends ConsumerStatefulWidget {
  const ConsultationsScreen({super.key});

  @override
  ConsumerState<ConsultationsScreen> createState() =>
      _ConsultationsScreenState();
}

class _ConsultationsScreenState extends ConsumerState<ConsultationsScreen> {
  final _scroll = ScrollController();
  final _refreshKey = GlobalKey<RefreshIndicatorState>();
  var _tab = ClientConsultationTab.upcoming;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        ref.read(clientConsultationsProvider(_tab).notifier).loadMore();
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
    final signedIn = ref.watch(authControllerProvider) is SignedIn;
    return TabReselectListener(
      controller: _scroll,
      refreshKey: _refreshKey,
      onReload: signedIn
          ? ref.read(clientConsultationsProvider(_tab).notifier).refresh
          : null,
      child: ListPageScaffold(
        title: l10n.consultationsTitle,
        actions: [
          CircleIconButton(
            key: const Key('consultations.book'),
            icon: Icons.add_rounded,
            tooltip: l10n.consultationsBookCta,
            onPressed: _bookNew,
          ),
        ],
        filters: signedIn
            ? ChipRow(
                children: [
                  for (final (tab, label) in [
                    (
                      ClientConsultationTab.upcoming,
                      l10n.consultationsTabUpcoming,
                    ),
                    (
                      ClientConsultationTab.inProgress,
                      l10n.consultationsTabInProgress,
                    ),
                    (
                      ClientConsultationTab.awaitingSummary,
                      l10n.consultationsTabAwaitingSummary,
                    ),
                    (ClientConsultationTab.past, l10n.consultationsTabPast),
                  ])
                    AppChip(
                      key: Key('consultations.tab.${tab.value}'),
                      label: label,
                      selected: _tab == tab,
                      onTap: () => setState(() => _tab = tab),
                    ),
                ],
              )
            : null,
        body: signedIn
            ? _list(context)
            : SignInPrompt(
                icon: Icons.event_note_outlined,
                message: l10n.consultationSignIn,
              ),
      ),
    );
  }

  void _bookNew() => context.go(Routes.lawyers);

  Widget _list(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final list = ref.watch(clientConsultationsProvider(_tab));
    final controller = ref.read(clientConsultationsProvider(_tab).notifier);
    if (list.items.isEmpty && list.loading) return const LoadingView();
    if (list.items.isEmpty && list.error != null) {
      return ErrorState(
        error: list.error,
        fallback: l10n.consultationsLoadError,
        onRetry: controller.refresh,
      );
    }
    return RefreshIndicator(
      key: _refreshKey,
      onRefresh: controller.refresh,
      child: list.items.isEmpty
          ? ListView(
              key: const Key('consultations.list'),
              // Short content still pulls to refresh.
              physics: const AlwaysScrollableScrollPhysics(),
              padding: listPadding(context),
              children: [
                EmptyState(
                  icon: Icons.event_note_outlined,
                  title: switch (_tab) {
                    ClientConsultationTab.upcoming =>
                      l10n.consultationsEmptyUpcoming,
                    ClientConsultationTab.inProgress =>
                      l10n.consultationsEmptyInProgress,
                    ClientConsultationTab.awaitingSummary =>
                      l10n.consultationsEmptyAwaitingSummary,
                    ClientConsultationTab.past => l10n.consultationsEmptyPast,
                  },
                  action: AppButton(
                    label: l10n.consultationsBookCta,
                    icon: Icons.add_rounded,
                    variant: AppButtonVariant.brand,
                    expand: false,
                    onPressed: _bookNew,
                  ),
                ),
              ],
            )
          : ListView.separated(
              key: const Key('consultations.list'),
              controller: _scroll,
              physics: const AlwaysScrollableScrollPhysics(),
              padding: listPadding(context),
              itemCount: list.items.length + (list.loading ? 1 : 0),
              separatorBuilder: (_, _) => const SizedBox(height: Space.sm),
              itemBuilder: (context, index) {
                if (index == list.items.length) {
                  return const LoadingView(compact: true);
                }
                final item = list.items[index];
                return ConsultationTile.client(
                  consultation: item,
                  onTap: () => context.push(Routes.consultation(item.slug)),
                );
              },
            ),
    );
  }
}
