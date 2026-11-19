import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../theme/tokens/dimens.dart';
import 'assistant_avatar.dart';

// The round red AI button over the lawyer tabs (mobile-app.md §4.1, 14):
// opens the lawyer's assistant full screen (staff-ai-assistant.md §8).
class AssistantFab extends StatelessWidget {
  const AssistantFab({super.key});

  @override
  Widget build(BuildContext context) => Tooltip(
    message: AppLocalizations.of(context).lawyerAssistantOpen,
    child: Material(
      key: const Key('lawyer.assistantFab'),
      shape: const CircleBorder(),
      elevation: 3,
      shadowColor: Colors.black26,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: () => context.push(Routes.lawyerAssistant),
        child: const AssistantAvatar(size: Sizes.fab),
      ),
    ),
  );
}
