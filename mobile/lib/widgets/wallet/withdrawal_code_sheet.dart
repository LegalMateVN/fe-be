import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';
import '../../services/core/api_exception.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';
import '../ui/state_views.dart';

// The second step of a withdrawal (phase2-data-model.md §3.3): the 6-digit
// code mailed for this account and amount. Nothing moves until it is
// confirmed; dismissing the sheet drops the request. The request made, or
// null.
class WithdrawalCodeSheet extends ConsumerStatefulWidget {
  const WithdrawalCodeSheet({
    super.key,
    required this.bankAccountId,
    required this.amount,
    required this.summary,
    required this.sent,
    this.leading,
  });

  final int bankAccountId;
  final int amount;
  // "Rút 500.000 ₫ về Vietcombank ••••5678."
  final String summary;
  final WithdrawalCodeSent sent;
  // The bank's logo before the summary.
  final Widget? leading;

  // The backend's one-code-a-minute limit (WithdrawalCodeService).
  static const resendCooldown = 60;

  static Future<Withdrawal?> show(
    BuildContext context, {
    required int bankAccountId,
    required int amount,
    required String summary,
    required WithdrawalCodeSent sent,
    Widget? leading,
  }) => showModalBottomSheet<Withdrawal>(
    context: context,
    useRootNavigator: true,
    isScrollControlled: true,
    builder: (_) => WithdrawalCodeSheet(
      bankAccountId: bankAccountId,
      amount: amount,
      summary: summary,
      sent: sent,
      leading: leading,
    ),
  );

  @override
  ConsumerState<WithdrawalCodeSheet> createState() =>
      _WithdrawalCodeSheetState();
}

class _WithdrawalCodeSheetState extends ConsumerState<WithdrawalCodeSheet> {
  final _code = TextEditingController();
  late WithdrawalCodeSent _sent = widget.sent;
  int _secondsLeft = WithdrawalCodeSheet.resendCooldown;
  Timer? _timer;
  bool _confirming = false;
  bool _resending = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _code.addListener(() => setState(() {}));
    _startCooldown();
  }

  @override
  void dispose() {
    _timer?.cancel();
    _code.dispose();
    super.dispose();
  }

  void _startCooldown() {
    _timer?.cancel();
    _secondsLeft = WithdrawalCodeSheet.resendCooldown;
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() => _secondsLeft--);
      if (_secondsLeft <= 0) timer.cancel();
    });
  }

  String get _digits => _code.text.replaceAll(RegExp(r'[^0-9]'), '');

  Future<void> _confirm() async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _confirming = true;
      _error = null;
    });
    try {
      final request = await ref
          .read(withdrawalServiceProvider)
          .create(
            bankAccountId: widget.bankAccountId,
            amount: widget.amount,
            code: _digits,
          );
      if (mounted) Navigator.pop(context, request);
    } on ApiException catch (error) {
      setState(() {
        _confirming = false;
        _error = errorMessage(l10n, error, fallback: l10n.withdrawCreateError);
      });
    }
  }

  Future<void> _resend() async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _resending = true;
      _error = null;
    });
    try {
      final sent = await ref
          .read(withdrawalServiceProvider)
          .sendCode(bankAccountId: widget.bankAccountId, amount: widget.amount);
      setState(() {
        _sent = sent;
        _code.clear();
        _startCooldown();
      });
    } on ApiException catch (error) {
      setState(
        () => _error = errorMessage(
          l10n,
          error,
          fallback: l10n.withdrawCodeSendError,
        ),
      );
    } finally {
      if (mounted) setState(() => _resending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final until = DateFormat('HH:mm').format(_sent.expiresAt.toLocal());
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Space.page,
        0,
        Space.page,
        Space.md + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                l10n.withdrawCodeTitle,
                style: theme.textTheme.headlineSmall,
              ),
              const SizedBox(height: Space.xxs),
              Row(
                children: [
                  if (widget.leading != null) ...[
                    widget.leading!,
                    const SizedBox(width: Space.sm),
                  ],
                  Expanded(
                    child: Text(
                      widget.summary,
                      style: theme.textTheme.bodyMedium,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: Space.sm),
              Container(
                padding: const EdgeInsets.all(Space.sm),
                decoration: BoxDecoration(
                  color: p.surfaceMuted,
                  borderRadius: BorderRadius.circular(Radii.md),
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(Icons.mark_email_read_outlined, color: p.brand),
                    const SizedBox(width: Space.xs),
                    Expanded(
                      child: Text(
                        l10n.withdrawCodeSentTo(_sent.sentTo, until),
                        style: theme.textTheme.bodySmall,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: Space.md),
              AppTextField(
                controller: _code,
                fieldKey: const Key('withdrawCode.field'),
                label: l10n.withdrawCodeLabel,
                required: true,
                keyboardType: TextInputType.number,
                autofillHints: const [AutofillHints.oneTimeCode],
                textInputAction: TextInputAction.done,
                onSubmitted: (_) {
                  if (_digits.length == 6) _confirm();
                },
              ),
              Align(
                alignment: Alignment.centerLeft,
                child: TextButton.icon(
                  key: const Key('withdrawCode.resend'),
                  onPressed: _secondsLeft > 0 || _resending ? null : _resend,
                  icon: const Icon(Icons.refresh_rounded, size: 18),
                  label: Text(
                    _secondsLeft > 0
                        ? l10n.withdrawCodeResendIn(_secondsLeft)
                        : l10n.withdrawCodeResend,
                  ),
                ),
              ),
              if (_error != null) ...[
                FormBanner.error(_error!),
                const SizedBox(height: Space.sm),
              ],
              AppButton(
                key: const Key('withdrawCode.confirm'),
                label: l10n.withdrawCodeConfirm,
                loading: _confirming,
                onPressed: _digits.length == 6 ? _confirm : null,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
