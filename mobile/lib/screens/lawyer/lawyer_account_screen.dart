import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/auth_state.dart';
import '../../widgets/account_summary.dart';

class LawyerAccountScreen extends ConsumerWidget {
  const LawyerAccountScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      appBar: AppBar(title: Text(l10n.lawyerArea)),
      // The router keeps signed-out users out of the lawyer area.
      body: auth is SignedIn ? AccountSummary(user: auth.user) : null,
    );
  }
}
