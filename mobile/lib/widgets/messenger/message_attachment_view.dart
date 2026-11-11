import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/conversation.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/dialogs.dart';
import '../ui/image_viewer.dart';

// "1.2 MB", "340 KB".
String formatFileSize(int bytes) => bytes >= 1024 * 1024
    ? '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB'
    : '${(bytes / 1024).ceil().clamp(1, 1024)} KB';

// Opens a sent file in the phone's own viewer (the link is short-lived and
// on the backend, so nothing is downloaded first).
Future<void> openMessageFile(
  BuildContext context,
  MessageAttachment file,
) async {
  final l10n = AppLocalizations.of(context);
  final opened = await launchUrl(
    Uri.parse(Env.reachable(file.url)),
    mode: LaunchMode.externalApplication,
  ).catchError((Object _) => false);
  if (!opened && context.mounted) showToast(context, l10n.chatFileOpenError);
}

// One file of a message, standing on its own rather than inside the
// bubble (the web's ChatAttachmentView): a picture shows itself (tap for
// full screen), anything else is a named card with its size.
class MessageAttachmentView extends StatelessWidget {
  const MessageAttachmentView({super.key, required this.file});

  final MessageAttachment file;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    final url = Env.reachable(file.url);
    if (file.isImage) {
      return GestureDetector(
        key: Key('message.file.${file.fileName}'),
        onTap: () => showImageViewer(context, url),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(Radii.md),
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxHeight: 240, maxWidth: 240),
            child: Image.network(
              url,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => Container(
                width: 120,
                height: 120,
                color: p.surfaceMuted,
                child: Icon(
                  Icons.broken_image_outlined,
                  color: p.textSecondary,
                ),
              ),
            ),
          ),
        ),
      );
    }
    return Material(
      color: p.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(Radii.md),
        side: BorderSide(color: p.border),
      ),
      child: InkWell(
        key: Key('message.file.${file.fileName}'),
        borderRadius: BorderRadius.circular(Radii.md),
        onTap: () => openMessageFile(context, file),
        child: SizedBox(
          width: 240,
          child: Padding(
            padding: const EdgeInsets.all(Space.sm),
            child: Row(
              children: [
                Container(
                  padding: const EdgeInsets.all(Space.xs),
                  decoration: BoxDecoration(
                    color: p.brandSoft,
                    borderRadius: BorderRadius.circular(Radii.xs),
                  ),
                  child: Icon(Icons.picture_as_pdf_outlined, color: p.brand),
                ),
                const SizedBox(width: Space.sm),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        file.fileName,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: theme.textTheme.labelLarge,
                      ),
                      Text(
                        '${file.isPdf ? 'PDF' : file.mimeType} · '
                        '${formatFileSize(file.size)}',
                        style: theme.textTheme.labelSmall?.copyWith(
                          color: p.textSecondary,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
