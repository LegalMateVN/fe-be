import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/dimens.dart';

// One line in the middle of the dark call screen (ended, cannot call,
// could not load), with the way back.
class CallNotice extends StatelessWidget {
  const CallNotice({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return SafeArea(
      child: Center(
        child: Padding(
          padding: const EdgeInsets.all(Space.xl),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Text(
                text,
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyLarge
                    ?.copyWith(color: Colors.white),
              ),
              const SizedBox(height: Space.lg),
              OutlinedButton(
                key: const Key('call.back'),
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.white,
                  side: const BorderSide(color: Colors.white54),
                  shape: const StadiumBorder(),
                ),
                onPressed: () => Navigator.of(context).maybePop(),
                child: Text(l10n.callBack),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
