import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/wallet/cancel_topup_dialog.dart';
import '../../widgets/wallet/topup_result_view.dart';

// One top-up's result (web /wallet/topups/:orderCode), shown after the
// gateway's page closes and from the recent list. Asks the backend, which
// asks the gateway, until the order is no longer pending.
class TopupResultScreen extends ConsumerWidget {
  const TopupResultScreen({
    super.key,
    required this.orderCode,
    this.gatewayQuery = const {},
  });

  final String orderCode;
  // The query the gateway sent the user back with (resultCode, cancel...).
  final Map<String, String> gatewayQuery;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final provider = topupResultProvider((
      orderCode: int.tryParse(orderCode) ?? 0,
      attemptFailed: gatewaySaysNotPaid(gatewayQuery),
    ));
    final state = ref.watch(provider);
    final controller = ref.read(provider.notifier);

    Future<void> reopen() async {
      final url = state.order?.checkoutUrl;
      if (url == null) return;
      final returned = await ref.read(paymentBrowserProvider).open(url);
      controller.gatewayReturned(returned?.queryParameters);
    }

    Future<void> cancel() async {
      if (!await confirmCancelTopup(context)) return;
      try {
        await controller.cancel();
      } on ApiException catch (error) {
        if (context.mounted) {
          showToast(
            context,
            errorMessage(l10n, error, fallback: l10n.topupCancelError),
          );
        }
      }
    }

    final order = state.order;
    return DetailScaffold(
      title: l10n.topupResultTitle,
      bottomBar: order == null
          ? null
          : Row(
              children: [
                if (order.status.isUnpaidEnd) ...[
                  Expanded(
                    child: AppButton(
                      key: const Key('topup.tryAgain'),
                      label: l10n.topupTryAgain,
                      variant: AppButtonVariant.outline,
                      onPressed: () =>
                          context.pushReplacement(Routes.walletTopup),
                    ),
                  ),
                  const SizedBox(width: Space.sm),
                ],
                Expanded(
                  child: AppButton(
                    key: const Key('topup.done'),
                    label: l10n.done,
                    onPressed: () => context.pop(),
                  ),
                ),
              ],
            ),
      body: order == null
          ? state.error != null && !state.polling
                ? ErrorState(
                    error: state.error,
                    fallback: l10n.topupLoadError,
                    onRetry: controller.refresh,
                  )
                : const LoadingView()
          : ListView(
              padding: const EdgeInsets.fromLTRB(
                Space.page,
                Space.lg,
                Space.page,
                Space.xl,
              ),
              children: [
                TopupResultView(
                  state: state,
                  onReopen: reopen,
                  onRefresh: controller.refresh,
                  onCancel: cancel,
                ),
              ],
            ),
    );
  }
}
