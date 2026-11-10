import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../l10n/validation_messages.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/auth/auth_card.dart';
import '../../widgets/auth/auth_hero.dart';
import '../../widgets/auth/resend_verification_button.dart';
import '../../widgets/layout/hero_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_text_field.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/password_field.dart';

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
    return HeroScaffold(
      gradientHeight: 420,
      children: [
        if (context.canPop())
          Align(
            alignment: Alignment.centerLeft,
            child: CircleIconButton(
              icon: Icons.chevron_left_rounded,
              tone: CircleIconTone.light,
              size: 36,
              onPressed: () => context.pop(),
            ),
          ),
        AuthHero(greeting: l10n.authHello),
        AuthCard(
          heading: l10n.authGreeting,
          child: Form(
            key: _formKey,
            child: AutofillGroup(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  AppTextField(
                    controller: _email,
                    fieldKey: const Key('login.email'),
                    label: l10n.email,
                    hint: 'email@example.com',
                    required: true,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    validator: l10n.emailError,
                  ),
                  const SizedBox(height: Space.sm),
                  PasswordField(
                    controller: _password,
                    fieldKey: const Key('login.password'),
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
                    FormBanner.error(
                      _error!,
                      action: _emailNotVerified
                          ? ResendVerificationButton(email: _email.text)
                          : null,
                    ),
                    const SizedBox(height: Space.md),
                  ],
                  AppButton(
                    key: const Key('login.submit'),
                    label: l10n.signIn,
                    loading: _submitting,
                    onPressed: _submit,
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: Space.md),
        AuthCard(
          child: Column(
            children: [
              Text(
                l10n.noAccount,
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(height: Space.sm),
              AppButton(
                key: const Key('login.register'),
                label: l10n.createAccount,
                variant: AppButtonVariant.outline,
                icon: Icons.person_add_alt_1_outlined,
                onPressed: () => context.push(Routes.register),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
