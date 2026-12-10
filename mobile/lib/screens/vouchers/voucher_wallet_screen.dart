import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/voucher.dart';
import '../../services/core/api_exception.dart';
import '../../state/voucher_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_segmented.dart';
import '../../widgets/ui/app_text_field.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/vouchers/voucher_card.dart';

// The client's "Ví voucher" (accountant-voucher.md § B7, V2), the web's
// /vouchers: save a running campaign's code, then the usable / used /
// expired vouchers in three tabs, more as the list scrolls.
class VoucherWalletScreen extends ConsumerStatefulWidget {
  const VoucherWalletScreen({super.key});

  @override
  ConsumerState<VoucherWalletScreen> createState() =>
      _VoucherWalletScreenState();
}

class _VoucherWalletScreenState extends ConsumerState<VoucherWalletScreen> {
  final _scroll = ScrollController();
  final _code = TextEditingController();
  final _now = DateTime.now();
  var _tab = UserVoucherStatus.available;
  var _saving = false;
  String? _error;
  String? _added;

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        ref.read(myVouchersProvider(_tab).notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final code = _code.text.trim();
    if (code.isEmpty || _saving) return;
    final l10n = AppLocalizations.of(context);
    FocusScope.of(context).unfocus();
    setState(() {
      _saving = true;
      _error = null;
      _added = null;
    });
    try {
      final voucher = await ref.read(voucherServiceProvider).claim(code);
      if (!mounted) return;
      _code.clear();
      setState(() {
        _added = l10n.voucherAdded(voucher.name);
        _tab = UserVoucherStatus.available;
      });
      ref.invalidate(myVouchersProvider(UserVoucherStatus.available));
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(
        () =>
            _error = errorMessage(l10n, error, fallback: l10n.voucherAddError),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final list = ref.watch(myVouchersProvider(_tab));
    final controller = ref.read(myVouchersProvider(_tab).notifier);

    final header = Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          l10n.voucherWalletSubtitle,
          style: Theme.of(context).textTheme.bodySmall,
        ),
        const SizedBox(height: Space.md),
        AppTextField(
          controller: _code,
          label: l10n.voucherCodeLabel,
          hint: l10n.voucherCodeHint,
          fieldKey: const Key('voucher.code'),
          textCapitalization: TextCapitalization.characters,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _save(),
          onChanged: (_) => setState(() {}),
        ),
        const SizedBox(height: Space.sm),
        AppButton(
          key: const Key('voucher.save'),
          label: l10n.voucherSaveCode,
          icon: Icons.add_rounded,
          loading: _saving,
          onPressed: _code.text.trim().isEmpty ? null : _save,
        ),
        if (_error != null) ...[
          const SizedBox(height: Space.sm),
          FormBanner.error(_error!),
        ],
        if (_added != null) ...[
          const SizedBox(height: Space.sm),
          FormBanner.success(_added!),
        ],
        const SizedBox(height: Space.md),
        AppSegmented<UserVoucherStatus>(
          value: _tab,
          onChanged: (tab) => setState(() => _tab = tab),
          options: [
            SegmentOption(
              UserVoucherStatus.available,
              l10n.voucherTabAvailable,
            ),
            SegmentOption(UserVoucherStatus.used, l10n.voucherTabUsed),
            SegmentOption(UserVoucherStatus.expired, l10n.voucherTabExpired),
          ],
        ),
        const SizedBox(height: Space.md),
      ],
    );

    final Widget? placeholder;
    if (list.items.isEmpty && list.loading) {
      placeholder = const LoadingView(compact: true);
    } else if (list.items.isEmpty && list.error != null) {
      placeholder = ErrorState(
        compact: true,
        error: list.error,
        fallback: l10n.voucherLoadError,
        onRetry: controller.refresh,
      );
    } else if (list.items.isEmpty) {
      placeholder = EmptyState(
        compact: true,
        icon: Icons.confirmation_number_outlined,
        title: switch (_tab) {
          UserVoucherStatus.available => l10n.voucherEmptyAvailable,
          UserVoucherStatus.used => l10n.voucherEmptyUsed,
          UserVoucherStatus.expired => l10n.voucherEmptyExpired,
        },
      );
    } else {
      placeholder = null;
    }

    return DetailScaffold(
      title: l10n.voucherWalletTitle,
      body: RefreshIndicator(
        onRefresh: controller.refresh,
        child: ListView.separated(
          key: const Key('voucher.list'),
          controller: _scroll,
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.fromLTRB(
            Space.page,
            Space.sm,
            Space.page,
            Space.xl,
          ),
          itemCount: placeholder != null
              ? 2
              : list.items.length + 1 + (list.loading ? 1 : 0),
          separatorBuilder: (_, index) =>
              SizedBox(height: index == 0 ? 0 : Space.sm),
          itemBuilder: (context, index) {
            if (index == 0) return header;
            if (placeholder != null) return placeholder;
            if (index > list.items.length) {
              return const LoadingView(compact: true);
            }
            return VoucherCard(voucher: list.items[index - 1], now: _now);
          },
        ),
      ),
    );
  }
}
