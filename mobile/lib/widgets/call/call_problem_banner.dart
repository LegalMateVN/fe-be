import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// What went wrong with the call, above its controls: a refused microphone
// or camera (with the way to the phone's Settings, where it is allowed
// again), a dropped connection (with "Try again").
class CallProblemBanner extends StatelessWidget {
  const CallProblemBanner({
    super.key,
    required this.text,
    this.onRetry,
    this.onOpenSettings,
  });

  final String text;
  final VoidCallback? onRetry;
  final VoidCallback? onOpenSettings;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    const action = TextStyle(color: Colors.white, fontWeight: FontWeight.w700);
    return Container(
      key: const Key('call.problem'),
      width: double.infinity,
      margin: const EdgeInsets.symmetric(horizontal: Space.page),
      padding: const EdgeInsets.symmetric(
        horizontal: Space.md,
        vertical: Space.sm,
      ),
      decoration: BoxDecoration(
        color: CallColors.problem,
        borderRadius: BorderRadius.circular(Radii.sm),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(
              text,
              style: Theme.of(context).textTheme.bodySmall
                  ?.copyWith(color: Colors.white),
            ),
          ),
          if (onOpenSettings != null)
            TextButton(
              key: const Key('call.openSettings'),
              onPressed: onOpenSettings,
              child: Text(l10n.callOpenSettings, style: action),
            ),
          if (onRetry != null)
            TextButton(
              key: const Key('call.retry'),
              onPressed: onRetry,
              child: Text(l10n.callRetry, style: action),
            ),
        ],
      ),
    );
  }
}
