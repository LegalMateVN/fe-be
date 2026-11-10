import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/app_router.dart';
import '../../state/auth_state.dart';
import '../../widgets/brand_mark.dart';

// The client home page; lawyer search and the AI assistant come in the
// next PR.
class ClientHomeScreen extends ConsumerWidget {
  const ClientHomeScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      appBar: AppBar(title: const BrandMark(), centerTitle: false),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          if (auth is SignedIn) ...[
            Text(
              l10n.homeGreeting(auth.user.name),
              key: const Key('home.greeting'),
              style: theme.textTheme.titleMedium,
            ),
            const SizedBox(height: 12),
          ],
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: theme.colorScheme.primaryContainer,
              borderRadius: BorderRadius.circular(16),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  l10n.homeGuestTitle,
                  style: theme.textTheme.titleLarge?.copyWith(
                    color: theme.colorScheme.onPrimaryContainer,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (auth is! SignedIn) ...[
                  const SizedBox(height: 8),
                  Text(
                    l10n.homeGuestBody,
                    style: TextStyle(
                      color: theme.colorScheme.onPrimaryContainer,
                    ),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    key: const Key('home.signIn'),
                    onPressed: () => context.push(Routes.login),
                    child: Text(l10n.signIn),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
