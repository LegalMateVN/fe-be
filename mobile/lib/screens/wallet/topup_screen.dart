import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../models/topup.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/auth_state.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/titled_card.dart';
import '../../widgets/wallet/amount_input.dart';
import '../../widgets/wallet/cancel_topup_dialog.dart';
import '../../widgets/wallet/pending_topup_banner.dart';
import '../../widgets/wallet/topup_order_tile.dart';
import '../../widgets/wallet/topup_provider_tile.dart';

// Shortcut amounts (VND), as the web's top-up form.
const _quickAmounts = [50000, 100000, 200000, 500000, 1000000];

// Top up (web /wallet/topup): pick a gateway and an amount, pay on the
// gateway's page in an in-app browser, land on the order's result. An
// unfinished order offers to resume or cancel; the last five are listed.
class TopupScreen extends ConsumerStatefulWidget {
  const TopupScreen({super.key});

  @override
  ConsumerState<TopupScreen> createState() => _TopupScreenState();
}

class _TopupScreenState extends ConsumerState<TopupScreen> {
  final _formKey = GlobalKey<FormState>();
  final _amount = TextEditingController();
  PaymentProvider? _provider;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _amount.dispose();
    super.dispose();
  }

  // Pays `order` on the gateway's page, then shows how it went.
  Future<void> _pay(TopupOrder order) async {
    final returned = await ref
        .read(paymentBrowserProvider)
        .open(order.checkoutUrl!);
    if (!mounted) return;
    context.pushReplacement(
      Routes.topupResult(
        '${order.orderCode}',
        gatewayQuery: returned?.queryParameters,
      ),
    );
  }

  Future<void> _submit(TopupOptions options) async {
    final provider = _provider ?? _firstEnabled(options);
    if (provider == null || !_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final order = await ref
          .read(topupServiceProvider)
          .create(provider, parseAmount(_amount.text)!);
      if (order.checkoutUrl == null) throw const ApiException();
      await _pay(order);
    } on ApiException catch (error) {
      setState(
        () =>
            _error = errorMessage(l10n, error, fallback: l10n.topupCreateError),
      );
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  Future<void> _cancelPending(TopupOrder order) async {
    final l10n = AppLocalizations.of(context);
    if (!await confirmCancelTopup(context)) return;
    try {
      await ref.read(topupServiceProvider).cancel(order.orderCode);
      ref.invalidate(recentTopupsProvider);
    } on ApiException catch (error) {
      if (mounted) {
        showToast(
          context,
          errorMessage(l10n, error, fallback: l10n.topupCancelError),
        );
      }
    }
  }

  PaymentProvider? _firstEnabled(TopupOptions options) =>
      options.providers.where((p) => p.enabled).firstOrNull?.provider;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final auth = ref.watch(authControllerProvider);
    if (auth is SignedIn && auth.user.role == UserRole.lawyer) {
      return DetailScaffold(
        title: l10n.walletTopupTitle,
        body: EmptyState(
          icon: Icons.account_balance_wallet_outlined,
          title: l10n.topupLawyerOnly,
        ),
      );
    }
    final options = ref.watch(topupOptionsProvider);
    final recent = ref.watch(recentTopupsProvider).value ?? const [];
    final pending = recent.where((order) => order.canResume).firstOrNull;

    return DetailScaffold(
      title: l10n.walletTopupTitle,
      bottomBar: options.value == null
          ? null
          : AppButton(
              key: const Key('topup.submit'),
              label: l10n.topupSubmit,
              loading: _submitting,
              onPressed: () => _submit(options.value!),
            ),
      body: options.when(
        loading: () => const LoadingView(),
        error: (error, _) => ErrorState(
          error: error,
          fallback: l10n.topupLoadError,
          onRetry: () => ref.invalidate(topupOptionsProvider),
        ),
        data: (options) {
          final selected = _provider ?? _firstEnabled(options);
          final sandbox = options.providers
              .where((p) => p.provider == selected && p.sandbox)
              .isNotEmpty;
          String vnd(int v) => formatVnd(v, l10n.localeName);
          final range = l10n.topupAmountRange(
            vnd(options.minAmount),
            vnd(options.maxAmount),
          );
          return ListView(
            padding: const EdgeInsets.fromLTRB(
              Space.page,
              Space.lg,
              Space.page,
              Space.xl,
            ),
            children: [
              Text(
                l10n.topupHeading,
                style: Theme.of(context).textTheme.displaySmall,
              ),
              const SizedBox(height: Space.xs),
              Text(
                l10n.topupSubtitle,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: Space.lg),
              if (pending != null) ...[
                PendingTopupBanner(
                  order: pending,
                  onResume: () => _pay(pending),
                  onCancel: () => _cancelPending(pending),
                ),
                const SizedBox(height: Space.md),
              ],
              Text(
                l10n.topupMethodLabel,
                style: Theme.of(context).textTheme.titleMedium,
              ),
              const SizedBox(height: Space.xs),
              for (final option in options.providers) ...[
                TopupProviderTile(
                  option: option,
                  selected: option.provider == selected,
                  onTap: _submitting
                      ? null
                      : () => setState(() => _provider = option.provider),
                ),
                const SizedBox(height: Space.xs),
              ],
              if (sandbox) FormBanner.success(l10n.topupSandboxHint),
              const SizedBox(height: Space.md),
              Form(
                key: _formKey,
                child: AmountInput(
                  controller: _amount,
                  fieldKey: const Key('topup.amount'),
                  label: l10n.topupAmountLabel,
                  quickAmounts: _quickAmounts,
                  hint: range,
                  enabled: !_submitting,
                  validator: (text) {
                    final amount = parseAmount(text ?? '');
                    return amount == null ||
                            amount < options.minAmount ||
                            amount > options.maxAmount
                        ? range
                        : null;
                  },
                ),
              ),
              if (_error != null) ...[
                const SizedBox(height: Space.sm),
                FormBanner.error(_error!),
              ],
              if (recent.isNotEmpty) ...[
                const SizedBox(height: Space.lg),
                TitledCard(
                  title: l10n.topupRecentTitle,
                  child: Column(
                    children: [
                      for (final order in recent)
                        TopupOrderTile(
                          order: order,
                          onTap: () => context.push(
                            Routes.topupResult('${order.orderCode}'),
                          ),
                        ),
                    ],
                  ),
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}
