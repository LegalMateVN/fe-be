import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_card.dart';

// The way to the consultation's room, as the web's OpenChatCard: the
// messages live in the inbox (Hùng's screens), not on this page. A call is
// offered while a "chat + call" consultation is on.
class OpenChatCard extends StatelessWidget {
  const OpenChatCard({
    super.key,
    required this.conversationSlug,
    this.canCall = false,
    this.callLabel,
  });

  final String conversationSlug;
  final bool canCall;
  // Who is called; "Gọi luật sư" when not given (the client's side).
  final String? callLabel;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return AppCard(
      bordered: false,
      shadow: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.chat_bubble_outline_rounded, color: p.brand),
              const SizedBox(width: Space.sm),
              Expanded(
                child: Text(
                  l10n.consultationChatHint,
                  style: Theme.of(context).textTheme.bodyMedium,
                ),
              ),
            ],
          ),
          const SizedBox(height: Space.sm),
          Row(
            children: [
              Expanded(
                child: AppButton(
                  key: const Key('consultation.openChat'),
                  label: l10n.consultationChatOpen,
                  icon: Icons.forum_outlined,
                  compact: true,
                  onPressed: () =>
                      context.push(Routes.conversation(conversationSlug)),
                ),
              ),
              if (canCall) ...[
                const SizedBox(width: Space.sm),
                Expanded(
                  child: AppButton(
                    key: const Key('consultation.call'),
                    label: callLabel ?? l10n.consultationCallOpen,
                    icon: Icons.call_outlined,
                    variant: AppButtonVariant.outline,
                    compact: true,
                    onPressed: () =>
                        context.push(Routes.call(conversationSlug)),
                  ),
                ),
              ],
            ],
          ),
        ],
      ),
    );
  }
}
