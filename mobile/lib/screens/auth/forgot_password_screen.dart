import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/validation_messages.dart';
import '../../services/core/api_exception.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/form_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_text_field.dart';
import '../../widgets/ui/form_banner.dart';

// Asks for the reset email; the link in it opens the reset screen in the
// app (a deep link, router/routes/deep_link_routes.dart) or the web page.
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
    return FormScaffold(
      title: l10n.forgotPasswordTitle,
      heading: l10n.forgotPasswordHeading,
      subheading: l10n.forgotPasswordSubtitle,
      submit: AppButton(
        key: const Key('forgot.submit'),
        label: l10n.forgotPasswordSubmit,
        loading: _submitting,
        onPressed: _submit,
      ),
      children: [
        Form(
          key: _formKey,
          child: AppTextField(
            controller: _email,
            fieldKey: const Key('forgot.email'),
            label: l10n.email,
            hint: 'email@example.com',
            required: true,
            keyboardType: TextInputType.emailAddress,
            textInputAction: TextInputAction.done,
            autofillHints: const [AutofillHints.email],
            onSubmitted: (_) => _submit(),
            validator: l10n.emailError,
          ),
        ),
        if (_error != null) ...[
          const SizedBox(height: Space.md),
          FormBanner.error(_error!),
        ],
        if (_sent != null) ...[
          const SizedBox(height: Space.md),
          FormBanner.success(_sent!),
        ],
      ],
    );
  }
}
