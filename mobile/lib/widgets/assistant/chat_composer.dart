import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../layout/bottom_inset.dart';
import '../ui/circle_icon_button.dart';

// The question box pinned under the conversation: a rounded field, the red
// send button (a stop button while an answer streams), the AI disclaimer.
// It clears the floating tab bar on its own.
class ChatComposer extends StatelessWidget {
  const ChatComposer({
    super.key,
    required this.controller,
    required this.sending,
    required this.onSend,
    required this.onStop,
  });

  final TextEditingController controller;
  final bool sending;
  final VoidCallback onSend;
  final VoidCallback onStop;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Container(
      padding: EdgeInsets.fromLTRB(
        Space.page,
        Space.xs,
        Space.page,
        Space.xs + bottomInset(context),
      ),
      decoration: BoxDecoration(
        color: p.background,
        border: Border(top: BorderSide(color: p.border)),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: Container(
                  padding: const EdgeInsets.symmetric(horizontal: Space.md),
                  decoration: BoxDecoration(
                    color: p.surface,
                    borderRadius: BorderRadius.circular(Radii.lg),
                    border: Border.all(color: p.border),
                  ),
                  child: TextField(
                    key: const Key('assistant.input'),
                    controller: controller,
                    minLines: 1,
                    maxLines: 5,
                    textInputAction: TextInputAction.newline,
                    style: theme.textTheme.bodyLarge,
                    decoration: InputDecoration(
                      border: InputBorder.none,
                      hintText: l10n.assistantPlaceholder,
                      hintStyle: theme.textTheme.bodyLarge?.copyWith(
                        color: p.textSecondary,
                      ),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: Space.xs),
              Padding(
                padding: const EdgeInsets.only(bottom: 2),
                child: ValueListenableBuilder(
                  valueListenable: controller,
                  builder: (context, value, _) => sending
                      ? CircleIconButton(
                          key: const Key('assistant.stop'),
                          icon: Icons.stop_rounded,
                          tone: CircleIconTone.dark,
                          tooltip: l10n.stopAnswer,
                          size: 48,
                          onPressed: onStop,
                        )
                      : CircleIconButton(
                          key: const Key('assistant.send'),
                          icon: Icons.arrow_upward_rounded,
                          tone: CircleIconTone.brand,
                          tooltip: l10n.send,
                          size: 48,
                          onPressed: value.text.trim().isEmpty ? null : onSend,
                        ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            l10n.aiDisclaimer,
            textAlign: TextAlign.center,
            style: theme.textTheme.labelSmall,
          ),
        ],
      ),
    );
  }
}
