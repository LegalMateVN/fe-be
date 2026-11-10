import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/core/api_exception.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';

// "Send the confirmation email again", then waits 60 seconds like the
// backend does for each email.
class ResendVerificationButton extends ConsumerStatefulWidget {
  const ResendVerificationButton({
    super.key,
    required this.email,
    this.startCoolingDown = false,
  });

  final String email;
  // True right after registering: the first email just left.
  final bool startCoolingDown;

  @override
  ConsumerState<ResendVerificationButton> createState() =>
      _ResendVerificationButtonState();
}

class _ResendVerificationButtonState
    extends ConsumerState<ResendVerificationButton> {
  static const cooldownSeconds = 60;

  Timer? _timer;
  int _secondsLeft = 0;
  bool _sending = false;
  String? _message;

  @override
  void initState() {
    super.initState();
    if (widget.startCoolingDown) _startCooldown();
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _startCooldown() {
    _secondsLeft = cooldownSeconds;
    _timer?.cancel();
    _timer = Timer.periodic(const Duration(seconds: 1), (timer) {
      setState(() => _secondsLeft--);
      if (_secondsLeft <= 0) timer.cancel();
    });
  }

  Future<void> _resend() async {
    setState(() => _sending = true);
    final l10n = AppLocalizations.of(context);
    try {
      _message = await ref
          .read(authServiceProvider)
          .resendVerification(widget.email.trim());
      _startCooldown();
    } on ApiException catch (error) {
      _message = error.message ?? l10n.connectionError;
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        AppButton(
          key: const Key('verify.resend'),
          variant: AppButtonVariant.outline,
          compact: true,
          loading: _sending,
          label: _secondsLeft > 0
              ? l10n.verifyResendIn(_secondsLeft)
              : l10n.verifyResend,
          onPressed: _secondsLeft > 0 ? null : _resend,
        ),
        if (_message != null) ...[
          const SizedBox(height: Space.xs),
          Text(
            _message!,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
      ],
    );
  }
}
