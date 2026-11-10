import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/app_router.dart';
import '../../services/api_exception.dart';
import '../../state/auth_state.dart';
import '../../widgets/auth_scaffold.dart';
import '../../widgets/form_message.dart';
import '../../widgets/validation_messages.dart';

// Asks for the reset email; the link in it opens the web page, where the
// new password is set.
class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});

  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _formKey = GlobalKey<FormState>();
  final _email = TextEditingController();
  bool _submitting = false;
  String? _error;
  String? _sent;

  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    setState(() {
      _submitting = true;
      _error = null;
      _sent = null;
    });
    try {
      _sent = await ref
          .read(authServiceProvider)
          .forgotPassword(_email.text.trim());
    } on ApiException catch (error) {
      _error = error.message ?? l10n.connectionError;
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return AuthScaffold(
      title: l10n.forgotPasswordTitle,
      subtitle: l10n.forgotPasswordSubtitle,
      showBack: true,
      child: Form(
        key: _formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextFormField(
              controller: _email,
              keyboardType: TextInputType.emailAddress,
              textInputAction: TextInputAction.done,
              autofillHints: const [AutofillHints.email],
              onFieldSubmitted: (_) => _submit(),
              decoration: InputDecoration(
                labelText: l10n.email,
                hintText: 'email@example.com',
              ),
              validator: l10n.emailError,
            ),
            const SizedBox(height: 20),
            if (_error != null) ...[
              FormMessage.error(_error!),
              const SizedBox(height: 16),
            ],
            if (_sent != null) ...[
              FormMessage.success(_sent!),
              const SizedBox(height: 16),
            ],
            FilledButton(
              onPressed: _submitting ? null : _submit,
              child: Text(l10n.forgotPasswordSubmit),
            ),
            const SizedBox(height: 8),
            TextButton(
              onPressed: () => context.go(Routes.login),
              child: Text(l10n.backToLogin),
            ),
          ],
        ),
      ),
    );
  }
}
