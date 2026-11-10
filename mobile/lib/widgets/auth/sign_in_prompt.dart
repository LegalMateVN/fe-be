import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/state_views.dart';

// In place of a client screen that needs an account.
class SignInPrompt extends StatelessWidget {
  const SignInPrompt({
    super.key,
    this.title,
    this.message,
    this.icon = Icons.lock_outline_rounded,
  });

  final String? title;
  final String? message;
  final IconData icon;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return SingleChildScrollView(
      child: EmptyState(
        icon: icon,
        title: title ?? l10n.signInPromptTitle,
        message: message ?? l10n.signInPrompt,
        action: SizedBox(
          width: 280,
          child: Column(
            children: [
              AppButton(
                key: const Key('prompt.signIn'),
                label: l10n.signIn,
                onPressed: () => context.push(Routes.login),
              ),
              const SizedBox(height: Space.xs),
              AppButton(
                label: l10n.register,
                variant: AppButtonVariant.outline,
                onPressed: () => context.push(Routes.register),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
