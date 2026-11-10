import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../router/app_router.dart';
import '../../services/api_exception.dart';
import '../../state/auth_state.dart';
import '../../widgets/auth_scaffold.dart';
import '../../widgets/form_message.dart';
import '../../widgets/password_field.dart';
import '../../widgets/resend_verification_button.dart';
import '../../widgets/validation_messages.dart';

// One sign-in screen for clients and lawyers; the router then opens the
// area of the account's role. Admins are turned away with a pointer to the
// web.
class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});

  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _submitting = false;
  String? _error;
  bool _emailNotVerified = false;

  @override
  void initState() {
    super.initState();
    // Why the app signed out on its own (session expired, account locked).
    final auth = ref.read(authControllerProvider);
    if (auth is SignedOut) _error = auth.notice;
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    setState(() {
      _submitting = true;
      _error = null;
      _emailNotVerified = false;
    });
    try {
      await ref
          .read(authControllerProvider.notifier)
          .login(_email.text, _password.text);
      // Off this screen, which may sit pushed on the client area; the
      // router then sends a lawyer on to the lawyer area.
      if (mounted) context.go(Routes.home);
    } on AdminNotSupported {
      _error = l10n.adminUseWeb('${Env.webBaseUrl}/admin/login');
    } on ApiException catch (error) {
      _error = error.message ?? l10n.connectionError;
      _emailNotVerified = error.reason == 'emailNotVerified';
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AuthScaffold(
      title: l10n.loginTitle,
      subtitle: l10n.loginSubtitle,
      showBack: context.canPop(),
      child: Form(
        key: _formKey,
        child: AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextFormField(
                key: const Key('login.email'),
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.email],
                decoration: InputDecoration(
                  labelText: l10n.email,
                  hintText: 'email@example.com',
                ),
                validator: l10n.emailError,
              ),
              const SizedBox(height: 16),
              PasswordField(
                key: const Key('login.password'),
                controller: _password,
                label: l10n.password,
                textInputAction: TextInputAction.done,
                onSubmitted: (_) => _submit(),
                validator: (value) => (value ?? '').isEmpty
                    ? l10n.validationPasswordRequired
                    : null,
              ),
              Align(
                alignment: Alignment.centerRight,
                child: TextButton(
                  onPressed: () => context.push(Routes.forgotPassword),
                  child: Text(l10n.forgotPassword),
                ),
              ),
              if (_error != null) ...[
                FormMessage.error(
                  _error!,
                  action: _emailNotVerified
                      ? ResendVerificationButton(email: _email.text)
                      : null,
                ),
                const SizedBox(height: 16),
              ],
              FilledButton(
                key: const Key('login.submit'),
                onPressed: _submitting ? null : _submit,
                child: Text(_submitting ? l10n.signingIn : l10n.signIn),
              ),
              const SizedBox(height: 20),
              Wrap(
                alignment: WrapAlignment.center,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(l10n.noAccount),
                  TextButton(
                    key: const Key('login.register'),
                    onPressed: () => context.push(Routes.register),
                    child: Text(l10n.register),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
