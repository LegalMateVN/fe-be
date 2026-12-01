import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../state/messaging_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../utils/links.dart';
import '../ui/app_button.dart';
import '../ui/image_viewer.dart';
import 'message_attachment_view.dart';
import 'party_avatar.dart';

// What a room is about, the way the web's details column shows it: who
// this is, the consultation in progress (and a way to it), then the files
// and links shared in the newest 100 messages. Read-only.
class ConversationDetailsSheet extends ConsumerWidget {
  const ConversationDetailsSheet({
    super.key,
    required this.room,
    required this.onOpenConsultation,
  });

  final ChatRoom room;
  final ValueChanged<String> onOpenConsultation;

  static Future<void> show(
    BuildContext context, {
    required ChatRoom room,
    required ValueChanged<String> onOpenConsultation,
  }) => showModalBottomSheet<void>(
    context: context,
    useRootNavigator: true,
    isScrollControlled: true,
    builder: (_) => DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.7,
      maxChildSize: 0.95,
      builder: (context, controller) => PrimaryScrollController(
        controller: controller,
        child: ConversationDetailsSheet(
          room: room,
          onOpenConsultation: onOpenConsultation,
        ),
      ),
    ),
  );

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final party = room.otherParty;
    final consultation = room.activeConsultation;
    final messages =
        ref.watch(conversationMediaProvider(room.conversationSlug)).value ??
        const <ConversationMessage>[];
    final files = [for (final m in messages) ...m.attachments];
    final links = [for (final m in messages) ...findLinks(m.content)];

    Widget heading(IconData icon, String text) => Padding(
      padding: const EdgeInsets.only(top: Space.lg, bottom: Space.xs),
      child: Row(
        children: [
          Icon(icon, size: 18, color: p.textSecondary),
          const SizedBox(width: Space.xs),
          Text(text, style: theme.textTheme.titleSmall),
        ],
      ),
    );
    Widget muted(String text) => Text(
      text,
      style: theme.textTheme.bodySmall?.copyWith(color: p.textSecondary),
    );

    return ListView(
      key: const Key('chat.details'),
      primary: true,
      padding: EdgeInsets.fromLTRB(
        Space.page,
        Space.xs,
        Space.page,
        Space.xl + MediaQuery.paddingOf(context).bottom,
      ),
      children: [
        Center(child: PartyAvatar(party: party, size: 80, viewable: true)),
        const SizedBox(height: Space.sm),
        Text(
          partyName(l10n, party),
          textAlign: TextAlign.center,
          style: theme.textTheme.titleLarge,
        ),
        if (!party.isActive && !party.isDeleted)
          Padding(
            padding: const EdgeInsets.only(top: Space.xxs),
            child: Center(child: muted(l10n.chatBlockedInactive)),
          ),
        heading(Icons.info_outline_rounded, l10n.chatDetailsConsultation),
        if (consultation == null)
          muted(l10n.chatDetailsNoConsultation)
        else
          Container(
            padding: const EdgeInsets.all(Space.sm),
            decoration: BoxDecoration(
              color: p.surfaceMuted,
              borderRadius: BorderRadius.circular(Radii.md),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  consultation.serviceName,
                  style: theme.textTheme.titleSmall,
                ),
                const SizedBox(height: Space.xxs),
                muted(formatDateTime(consultation.startAt)),
                const SizedBox(height: Space.sm),
                AppButton(
                  key: const Key('chat.openConsultation'),
                  label: l10n.chatOpenConsultation,
                  variant: AppButtonVariant.outline,
                  compact: true,
                  onPressed: () {
                    Navigator.pop(context);
                    onOpenConsultation(consultation.slug);
                  },
                ),
              ],
            ),
          ),
        heading(Icons.attach_file_rounded, l10n.chatDetailsFiles(files.length)),
        if (files.isEmpty)
          muted(l10n.chatDetailsNoFiles)
        else
          GridView.count(
            crossAxisCount: 3,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: Space.xs,
            crossAxisSpacing: Space.xs,
            children: [
              for (final file in files)
                InkWell(
                  key: Key('chat.details.file.${file.fileName}'),
                  borderRadius: BorderRadius.circular(Radii.sm),
                  onTap: () => file.isImage
                      ? showImageViewer(context, Env.reachable(file.url))
                      : openMessageFile(context, file),
                  child: Container(
                    clipBehavior: Clip.antiAlias,
                    decoration: BoxDecoration(
                      color: p.surfaceMuted,
                      borderRadius: BorderRadius.circular(Radii.sm),
                      border: Border.all(color: p.border),
                    ),
                    child: file.isImage
                        ? Image.network(
                            Env.reachable(file.url),
                            fit: BoxFit.cover,
                            errorBuilder: (_, _, _) => Icon(
                              Icons.broken_image_outlined,
                              color: p.textSecondary,
                            ),
                          )
                        : Padding(
                            padding: const EdgeInsets.all(Space.xs),
                            child: Column(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Icon(
                                  Icons.picture_as_pdf_outlined,
                                  color: p.brand,
                                ),
                                const SizedBox(height: Space.xxs),
                                Text(
                                  file.fileName,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  textAlign: TextAlign.center,
                                  style: theme.textTheme.labelSmall,
                                ),
                              ],
                            ),
                          ),
                  ),
                ),
            ],
          ),
        heading(Icons.link_rounded, l10n.chatDetailsLinks(links.length)),
        if (links.isEmpty)
          muted(l10n.chatDetailsNoLinks)
        else
          for (final link in links)
            InkWell(
              onTap: () => launchUrl(
                Uri.parse(link),
                mode: LaunchMode.externalApplication,
              ),
              child: Padding(
                padding: const EdgeInsets.symmetric(vertical: Space.xxs),
                child: Text(
                  link,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: theme.textTheme.bodySmall?.copyWith(color: p.brand),
                ),
              ),
            ),
      ],
    );
  }
}
