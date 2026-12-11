import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/voucher.dart';
import '../../services/core/api_exception.dart';
import '../../state/voucher_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';
import '../ui/state_views.dart';

// The voucher part of the booking sheet, as BookingVoucherPicker on the web
// (accountant-voucher.md § B4 step 4, V3): the client's vouchers with what
// each takes off this hire, the biggest discount picked to start with, and
// a field for a code they were given. Only a preview: booking works the
// discount out again.
class BookingVoucherPicker extends ConsumerStatefulWidget {
  const BookingVoucherPicker({
    super.key,
    required this.serviceId,
    required this.instant,
    required this.selected,
    required this.onChanged,
    this.enabled = true,
  });

  final int serviceId;
  final bool instant;
  final VoucherOption? selected;
  final ValueChanged<VoucherOption?> onChanged;
  final bool enabled;

  @override
  ConsumerState<BookingVoucherPicker> createState() =>
      _BookingVoucherPickerState();
}

class _BookingVoucherPickerState extends ConsumerState<BookingVoucherPicker> {
  final _code = TextEditingController();
  bool _adding = false;
  String? _error;
  // Which voucher to pick when the list (re)loads: the best one the first
  // time, a code just added after that; null once done.
  Object? _pick = _best;
  static const _best = 'best';

  ({int serviceId, bool instant}) get _key =>
      (serviceId: widget.serviceId, instant: widget.instant);

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<void> _add() async {
    final code = _code.text.trim();
    if (code.isEmpty || _adding) return;
    final l10n = AppLocalizations.of(context);
    FocusScope.of(context).unfocus();
    setState(() {
      _adding = true;
      _error = null;
    });
    try {
      final voucher = await ref.read(voucherServiceProvider).claim(code);
      if (!mounted) return;
      _code.clear();
      _pick = voucher.id;
      ref.invalidate(voucherOptionsProvider(_key));
      ref.invalidate(myVouchersProvider(UserVoucherStatus.available));
    } on ApiException catch (error) {
      if (!mounted) return;
      setState(
        () =>
            _error = errorMessage(l10n, error, fallback: l10n.voucherAddError),
      );
    } finally {
      if (mounted) setState(() => _adding = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final p = context.palette;
    String money(int amount) => formatVnd(amount, l10n.localeName);

    ref.listen(voucherOptionsProvider(_key), (_, next) {
      // A refresh first shows the old list while loading: wait for the new
      // one, which has the code just added.
      if (next.isLoading || next.hasError || _pick == null) return;
      final items = next.value;
      if (items == null) return;
      final usable = items.where((item) => item.usable);
      final pick = _pick == _best
          ? usable.firstOrNull
          : usable.where((item) => item.id == _pick).firstOrNull;
      _pick = null;
      if (pick != null) widget.onChanged(pick);
    });
    final options = ref.watch(voucherOptionsProvider(_key));
    final items = options.value ?? const <VoucherOption>[];
    final bestId = items.where((item) => item.usable).firstOrNull?.id;

    String reason(VoucherOption option) => switch (option.unusableReason) {
      'notStarted' => l10n.voucherStartsAt(
        formatDateTime(option.voucher.startsAt),
      ),
      'minPrice' => l10n.bookingVoucherMinPrice(money(option.voucher.minPrice)),
      'mode' => l10n.bookingVoucherMode,
      'firstBookingOnly' => l10n.bookingVoucherFirstOnly,
      _ => l10n.bookingVoucherOver,
    };

    Widget choice({
      required Key key,
      required bool checked,
      required bool enabled,
      required VoidCallback onTap,
      required Widget child,
    }) => Padding(
      padding: const EdgeInsets.only(bottom: Space.xs),
      child: Material(
        color: checked ? p.brandSoft : Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(Radii.sm),
          side: BorderSide(color: checked ? p.brand : p.border),
        ),
        child: InkWell(
          key: key,
          borderRadius: BorderRadius.circular(Radii.sm),
          onTap: enabled && widget.enabled ? onTap : null,
          child: Opacity(
            opacity: enabled ? 1 : 0.55,
            child: Padding(
              padding: const EdgeInsets.symmetric(
                horizontal: Space.sm,
                vertical: Space.xs,
              ),
              child: child,
            ),
          ),
        ),
      ),
    );

    return Container(
      key: const Key('booking.vouchers'),
      padding: const EdgeInsets.all(Space.sm),
      decoration: BoxDecoration(
        border: Border.all(color: p.border),
        borderRadius: BorderRadius.circular(Radii.md),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.local_offer_outlined, size: 18, color: p.brand),
              const SizedBox(width: Space.xxs),
              Text(l10n.bookingVoucherTitle, style: theme.textTheme.titleSmall),
            ],
          ),
          const SizedBox(height: Space.xs),
          if (options.isLoading && !options.hasValue)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: Space.xs),
              child: Center(
                child: SizedBox.square(
                  dimension: 20,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
              ),
            )
          else if (options.hasError && !options.hasValue)
            Text(l10n.bookingVoucherLoadError, style: theme.textTheme.bodySmall)
          else if (items.isEmpty)
            Text(l10n.bookingVoucherEmpty, style: theme.textTheme.bodySmall)
          else ...[
            for (final option in items)
              choice(
                key: Key('booking.voucher.${option.id}'),
                checked: widget.selected?.id == option.id,
                enabled: option.usable,
                onTap: () => widget.onChanged(option),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            option.voucher.name,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: theme.textTheme.bodyMedium?.copyWith(
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Text(
                            [
                              ?option.voucher.code,
                              option.usable
                                  ? l10n.voucherExpiresAt(
                                      formatDateTime(option.voucher.endsAt),
                                    )
                                  : reason(option),
                            ].join(' · '),
                            style: theme.textTheme.bodySmall,
                          ),
                        ],
                      ),
                    ),
                    if (option.usable) ...[
                      const SizedBox(width: Space.xs),
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.end,
                        children: [
                          Text(
                            '−${money(option.discountAmount)}',
                            style: theme.textTheme.titleSmall?.copyWith(
                              color: p.success,
                            ),
                          ),
                          if (option.id == bestId && items.length > 1)
                            Text(
                              l10n.bookingVoucherBest,
                              style: theme.textTheme.labelSmall?.copyWith(
                                color: p.textSecondary,
                              ),
                            ),
                        ],
                      ),
                    ],
                  ],
                ),
              ),
            if (bestId != null)
              choice(
                key: const Key('booking.voucher.none'),
                checked: widget.selected == null,
                enabled: true,
                onTap: () => widget.onChanged(null),
                child: Text(
                  l10n.bookingVoucherNone,
                  style: theme.textTheme.bodyMedium?.copyWith(
                    color: p.textSecondary,
                  ),
                ),
              ),
          ],
          const SizedBox(height: Space.xs),
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: AppTextField(
                  controller: _code,
                  label: l10n.voucherCodeLabel,
                  hint: l10n.voucherCodeHint,
                  fieldKey: const Key('booking.voucherCode'),
                  textCapitalization: TextCapitalization.characters,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _add(),
                  onChanged: (_) => setState(() {}),
                ),
              ),
              const SizedBox(width: Space.xs),
              AppButton(
                key: const Key('booking.voucherAdd'),
                label: l10n.bookingVoucherAdd,
                variant: AppButtonVariant.outline,
                compact: true,
                expand: false,
                loading: _adding,
                onPressed: _code.text.trim().isEmpty || !widget.enabled
                    ? null
                    : _add,
              ),
            ],
          ),
          if (_error != null) ...[
            const SizedBox(height: Space.xs),
            FormBanner.error(_error!),
          ],
        ],
      ),
    );
  }
}
