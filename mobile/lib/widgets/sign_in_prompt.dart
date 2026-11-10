import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../l10n/generated/app_localizations.dart';
import '../router/app_router.dart';

// In place of a client screen that needs an account.
class SignInPrompt extends StatelessWidget {
  const SignInPrompt({super.key, this.message});

  final String? message;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 400),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Icon(
                Icons.lock_outline,
                size: 48,
                color: Theme.of(context).colorScheme.primary,
              ),
              const SizedBox(height: 12),
              Text(message ?? l10n.signInPrompt, textAlign: TextAlign.center),
              const SizedBox(height: 20),
              FilledButton(
                onPressed: () => context.push(Routes.login),
                child: Text(l10n.signIn),
              ),
              const SizedBox(height: 8),
              OutlinedButton(
                onPressed: () => context.push(Routes.register),
                child: Text(l10n.register),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
