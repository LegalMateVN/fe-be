import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/consultation.dart';
import '../../router/routes.dart';
import '../../state/account_state.dart';
import '../../state/booking_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/form_banner.dart';
import 'booking_sent_view.dart';
import 'booking_summary.dart';

// The last step of a booking, as BookingConfirmDialog on the web: what
// will be paid against the wallet balance, then the request. A scheduled
// booking ends on a "sent" message here; an instant request closes the
// sheet at once so its page can wait for the lawyer. Returns the
// consultation to open, if any.
class BookingConfirmSheet extends ConsumerStatefulWidget {
  const BookingConfirmSheet({
    super.key,
    required this.bookingKey,
    required this.view,
    required this.lawyerName,
  });

  final BookingKey bookingKey;
  // The form as it was when "Send" was tapped.
  final BookingView view;
  final String lawyerName;

  static Future<ClientConsultation?> show(
    BuildContext context, {
    required BookingKey bookingKey,
    required BookingView view,
    required String lawyerName,
  }) {
    // A fresh balance: it may have changed since the account tab read it.
    ProviderScope.containerOf(context).invalidate(walletSummaryProvider);
    return showModalBottomSheet<ClientConsultation>(
      context: context,
      useRootNavigator: true,
      isScrollControlled: true,
      builder: (_) => BookingConfirmSheet(
        bookingKey: bookingKey,
        view: view,
        lawyerName: lawyerName,
      ),
    );
  }

  @override
  ConsumerState<BookingConfirmSheet> createState() =>
      _BookingConfirmSheetState();
}

class _BookingConfirmSheetState extends ConsumerState<BookingConfirmSheet> {
  ClientConsultation? _booked;

  bool get _instant => widget.view.slot == null;

  Future<void> _confirm() async {
    final booked = await ref
        .read(bookingProvider(widget.bookingKey).notifier)
        .submit(widget.view);
    if (booked == null || !mounted) return;
    ref.invalidate(walletSummaryProvider);
    if (_instant) {
      Navigator.pop(context, booked);
    } else {
      setState(() => _booked = booked);
    }
  }

  @override
  Widget build(BuildContext context) => SafeArea(
    top: false,
    child: SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(Space.page, 0, Space.page, Space.md),
      child: _booked == null
          ? _review(context)
          : BookingSentView(
              booked: _booked!,
              lawyerName: widget.lawyerName,
              onView: () => Navigator.pop(context, _booked),
              onClose: () => Navigator.pop(context),
            ),
    ),
  );

  Widget _review(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final booking = ref.watch(bookingProvider(widget.bookingKey));
    final wallet = ref.watch(walletSummaryProvider);
    final service = widget.view.service!;
    final balance = wallet.value?.balance;
    final shortfall = balance == null
        ? 0
        : (service.price - balance).clamp(0, service.price);
    String money(int amount) => formatVnd(amount, l10n.localeName);
    final error = booking.error;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          _instant ? l10n.bookingConfirmInstantTitle : l10n.bookingConfirmTitle,
          style: theme.textTheme.headlineSmall,
        ),
        const SizedBox(height: 4),
        Text(l10n.bookingConfirmDescription, style: theme.textTheme.bodySmall),
        const SizedBox(height: Space.md),
        BookingSummary(
          service: service,
          channel: widget.view.channel,
          instant: _instant,
          startAt: widget.view.slot,
          lawyerName: widget.lawyerName,
        ),
        const SizedBox(height: Space.sm),
        Row(
          children: [
            Expanded(
              child: _Figure(
                label: l10n.bookingBalance,
                value: balance == null ? '…' : money(balance),
                valueKey: const Key('booking.balance'),
              ),
            ),
            Expanded(
              child: _Figure(
                label: l10n.bookingBalanceAfter,
                value: balance == null || shortfall > 0
                    ? '—'
                    : money(balance - service.price),
              ),
            ),
          ],
        ),
        const SizedBox(height: Space.sm),
        if (wallet.hasError && balance == null)
          FormBanner.error(l10n.bookingWalletError)
        else if (shortfall > 0)
          FormBanner.error(
            l10n.bookingInsufficient(money(shortfall)),
            action: AppButton(
              key: const Key('booking.topUp'),
              label: l10n.bookingTopUp,
              icon: Icons.account_balance_wallet_outlined,
              variant: AppButtonVariant.outline,
              compact: true,
              onPressed: () {
                Navigator.pop(context);
                context.push(Routes.walletTopup);
              },
            ),
          )
        else if (error != null)
          FormBanner.error(error.message ?? l10n.bookingError)
        else
          Text(
            _instant
                ? l10n.bookingInstantHoldNotice(
                    widget.view.rules?.instantResponseMinutes ?? 2,
                  )
                : l10n.bookingHoldNotice,
            style: theme.textTheme.bodySmall?.copyWith(color: p.textSecondary),
          ),
        const SizedBox(height: Space.md),
        AppButton(
          key: const Key('booking.confirm'),
          label: _instant ? l10n.bookingConfirmInstant : l10n.bookingConfirm,
          icon: _instant ? Icons.bolt_rounded : Icons.event_available_rounded,
          variant: AppButtonVariant.brand,
          loading: booking.submitting,
          onPressed: balance == null || shortfall > 0 ? null : _confirm,
        ),
        const SizedBox(height: Space.xs),
        AppButton(
          label: l10n.bookingBack,
          variant: AppButtonVariant.ghost,
          onPressed: booking.submitting ? null : () => Navigator.pop(context),
        ),
      ],
    );
  }
}

class _Figure extends StatelessWidget {
  const _Figure({required this.label, required this.value, this.valueKey});

  final String label;
  final String value;
  final Key? valueKey;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: theme.textTheme.bodySmall),
        Text(value, key: valueKey, style: theme.textTheme.titleSmall),
      ],
    );
  }
}
