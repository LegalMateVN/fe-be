import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/dialogs.dart';

enum SessionAction { rename, pin, delete }

// Rename, pin / unpin, delete a conversation (the web's row menu).
class SessionActionsSheet extends StatelessWidget {
  const SessionActionsSheet({super.key, required this.session});

  final ChatSession session;

  static Future<SessionAction?> show(
    BuildContext context,
    ChatSession session,
  ) => showModalBottomSheet<SessionAction>(
    context: context,
    useRootNavigator: true,
    builder: (_) => SessionActionsSheet(session: session),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    Widget item(
      SessionAction action,
      IconData icon,
      String label, {
      Color? color,
    }) => ListTile(
      key: Key('sessionAction.${action.name}'),
      contentPadding: const EdgeInsets.symmetric(horizontal: Space.page),
      leading: Icon(icon, color: color),
      title: Text(label, style: TextStyle(color: color)),
      onTap: () => Navigator.pop(context, action),
    );
    return SafeArea(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(
              Space.page,
              0,
              Space.page,
              Space.xs,
            ),
            child: Text(
              session.title.isEmpty ? l10n.untitledChat : session.title,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: Theme.of(context).textTheme.titleMedium,
            ),
          ),
          item(SessionAction.rename, Icons.edit_outlined, l10n.rename),
          item(
            SessionAction.pin,
            session.isPinned ? Icons.push_pin_outlined : Icons.push_pin_rounded,
            session.isPinned ? l10n.unpin : l10n.pin,
          ),
          item(
            SessionAction.delete,
            Icons.delete_outline_rounded,
            l10n.delete,
            color: p.brand,
          ),
          const SizedBox(height: Space.sm),
        ],
      ),
    );
  }
}

// The new title, or null when cancelled.
Future<String?> showRenameDialog(BuildContext context, ChatSession session) {
  final l10n = AppLocalizations.of(context);
  return showTextInputSheet(
    context,
    title: l10n.rename,
    label: l10n.chatTitle,
    initialValue: session.title,
    confirmLabel: l10n.save,
    fieldKey: const Key('rename.field'),
    confirmKey: const Key('rename.save'),
  );
}
