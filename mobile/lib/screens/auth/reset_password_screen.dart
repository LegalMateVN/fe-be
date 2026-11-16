import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/validation_messages.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/form_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/password_field.dart';
import '../../widgets/ui/password_rules.dart';
import '../../widgets/ui/state_views.dart';

// The page the reset link in the email opens, as the web's
// /reset-password: a new password with the rule checklist and its
// confirmation. Done, it says so and moves on to sign-in after a moment.
class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({super.key, required this.token});

  final String token;

  // How long the success message stays before sign-in, as on the web.
  static const doneDelay = Duration(milliseconds: 1200);

  @override
  ConsumerState<ResetPasswordScreen> createState() =>
      _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _submitting = false;
  bool _done = false;
  String? _error;
  Timer? _leave;

  @override
  void initState() {
    super.initState();
    _password.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _leave?.cancel();
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context);
    if (widget.token.isEmpty) {
      setState(() => _error = l10n.resetPasswordInvalidLink);
      return;
    }
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      await ref
          .read(authServiceProvider)
          .resetPassword(token: widget.token, newPassword: _password.text);
      _done = true;
      _leave = Timer(ResetPasswordScreen.doneDelay, _toSignIn);
    } on ApiException catch (error) {
      _error = errorMessage(l10n, error, fallback: l10n.resetPasswordFailed);
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  // Signed in on this phone already, the router sends the user on to their
  // area; the backend has ended the other sessions anyway.
  void _toSignIn() {
    if (mounted) context.go(Routes.login);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    const gap = SizedBox(height: Space.sm);
    return FormScaffold(
      title: l10n.resetPasswordTitle,
      heading: l10n.resetPasswordHeading,
      subheading: l10n.resetPasswordSubtitle,
      submit: _done
          ? AppButton(
              key: const Key('reset.signIn'),
              label: l10n.backToLogin,
              onPressed: _toSignIn,
            )
          : AppButton(
              key: const Key('reset.submit'),
              label: l10n.resetPasswordSubmit,
              loading: _submitting,
              onPressed: _submit,
            ),
      children: [
        if (_done)
          FormBanner.success(l10n.resetPasswordDone)
        else ...[
          if (_error != null) ...[FormBanner.error(_error!), gap],
          Form(
            key: _formKey,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                PasswordField(
                  controller: _password,
                  fieldKey: const Key('reset.password'),
                  label: l10n.newPassword,
                  hint: l10n.minPasswordPlaceholder,
                  autofillHints: const [AutofillHints.newPassword],
                  validator: l10n.passwordError,
                ),
                const SizedBox(height: Space.xs),
                PasswordRules(password: _password.text),
                gap,
                PasswordField(
                  controller: _confirm,
                  fieldKey: const Key('reset.confirm'),
                  label: l10n.confirmPassword,
                  autofillHints: const [AutofillHints.newPassword],
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _submit(),
                  validator: (v) => (v ?? '').isEmpty
                      ? l10n.validationConfirmPasswordRequired
                      : v != _password.text
                      ? l10n.validationPasswordMismatch
                      : null,
                ),
              ],
            ),
          ),
          gap,
          Align(
            child: TextButton.icon(
              key: const Key('reset.backToLogin'),
              onPressed: _toSignIn,
              icon: const Icon(Icons.arrow_back_rounded, size: 18),
              label: Text(l10n.backToLogin),
            ),
          ),
        ],
      ],
    );
  }
}
