import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/validation_messages.dart';
import '../../services/core/api_exception.dart';
import '../../state/account_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/form_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/password_field.dart';
import '../../widgets/ui/password_rules.dart';
import '../../widgets/ui/state_views.dart';

// Account → Change password, laid out like Tammi's "Thiết lập mật khẩu":
// current password, new one with the rule checklist, confirmation. The
// backend signs the other devices out.
class ChangePasswordScreen extends ConsumerStatefulWidget {
  const ChangePasswordScreen({super.key});

  @override
  ConsumerState<ChangePasswordScreen> createState() =>
      _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends ConsumerState<ChangePasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _confirm = TextEditingController();
  bool _saving = false;
  String? _error;
  String? _done;

  @override
  void initState() {
    super.initState();
    _next.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    setState(() {
      _saving = true;
      _error = null;
      _done = null;
    });
    try {
      final message = await ref
          .read(accountServiceProvider)
          .changePassword(
            currentPassword: _current.text,
            newPassword: _next.text,
          );
      _done = message.isEmpty ? l10n.passwordChanged : message;
      _current.clear();
      _next.clear();
      _confirm.clear();
    } on ApiException catch (error) {
      _error = errorMessage(l10n, error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    const gap = SizedBox(height: Space.sm);
    return FormScaffold(
      title: l10n.changePassword,
      heading: l10n.changePasswordHeading,
      subheading: l10n.changePasswordHint,
      submit: AppButton(
        key: const Key('password.submit'),
        label: l10n.done,
        loading: _saving,
        onPressed: _submit,
      ),
      children: [
        Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              PasswordField(
                controller: _current,
                fieldKey: const Key('password.current'),
                label: l10n.currentPassword,
                validator: (v) =>
                    (v ?? '').isEmpty ? l10n.validationPasswordRequired : null,
              ),
              gap,
              PasswordField(
                controller: _next,
                fieldKey: const Key('password.new'),
                label: l10n.newPassword,
                hint: l10n.minPasswordPlaceholder,
                autofillHints: const [AutofillHints.newPassword],
                validator: l10n.passwordError,
              ),
              const SizedBox(height: Space.xs),
              PasswordRules(password: _next.text),
              gap,
              PasswordField(
                controller: _confirm,
                fieldKey: const Key('password.confirm'),
                label: l10n.confirmPassword,
                autofillHints: const [AutofillHints.newPassword],
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _submit(),
                validator: (v) => (v ?? '').isEmpty
                    ? l10n.validationConfirmPasswordRequired
                    : v != _next.text
                    ? l10n.validationPasswordMismatch
                    : null,
              ),
            ],
          ),
        ),
        if (_error != null) ...[gap, FormBanner.error(_error!)],
        if (_done != null) ...[gap, FormBanner.success(_done!)],
      ],
    );
  }
}
