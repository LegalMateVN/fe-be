import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../theme/tokens/dimens.dart';
import '../layout/detail_scaffold.dart';
import '../ui/app_button.dart';
import '../ui/state_views.dart';
import 'resend_verification_button.dart';

// After registering: "check your email", resend, back to sign-in.
class VerificationSentView extends StatelessWidget {
  const VerificationSentView({super.key, required this.email});

  final String email;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return DetailScaffold(
      title: l10n.register,
      bottomBar: AppButton(
        key: const Key('verify.backToLogin'),
        label: l10n.backToLogin,
        onPressed: () => context.go(Routes.login),
      ),
      body: ListView(
        padding: const EdgeInsets.all(Space.page),
        children: [
          EmptyState(
            icon: Icons.mark_email_unread_outlined,
            title: l10n.verifySentTitle,
            message: l10n.verifySentBody(email),
          ),
          Text(
            l10n.verifySentHint,
            textAlign: TextAlign.center,
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: Space.md),
          ResendVerificationButton(email: email, startCoolingDown: true),
        ],
      ),
    );
  }
}
