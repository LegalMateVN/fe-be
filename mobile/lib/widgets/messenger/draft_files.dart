import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../services/conversation_service.dart';
import '../../services/device_input_service.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'message_attachment_view.dart';

// The files picked for the next message, each with a remove button: a
// picture shows itself, a PDF its name and size.
class DraftFiles extends StatelessWidget {
  const DraftFiles({
    super.key,
    required this.files,
    required this.onRemove,
    required this.enabled,
  });

  final List<PickedFile> files;
  final ValueChanged<int> onRemove;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return SizedBox(
      height: 76,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.only(top: 6, bottom: Space.xs),
        itemCount: files.length,
        separatorBuilder: (_, _) => const SizedBox(width: Space.xs),
        itemBuilder: (context, i) {
          final file = files[i];
          final isImage = messageFileMimeType(file.name).startsWith('image/');
          return Stack(
            clipBehavior: Clip.none,
            children: [
              Container(
                key: Key('chat.draft.${file.name}'),
                width: isImage ? 64 : 180,
                height: 64,
                clipBehavior: Clip.antiAlias,
                decoration: BoxDecoration(
                  color: p.surfaceMuted,
                  borderRadius: BorderRadius.circular(Radii.sm),
                  border: Border.all(color: p.border),
                ),
                child: isImage
                    ? Image.memory(file.bytes, fit: BoxFit.cover)
                    : Padding(
                        padding: const EdgeInsets.all(Space.xs),
                        child: Row(
                          children: [
                            Icon(Icons.picture_as_pdf_outlined, color: p.brand),
                            const SizedBox(width: 6),
                            Expanded(
                              child: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    file.name,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: theme.textTheme.labelMedium,
                                  ),
                                  Text(
                                    formatFileSize(file.bytes.length),
                                    style: theme.textTheme.labelSmall,
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                      ),
              ),
              Positioned(
                top: -6,
                right: -6,
                child: Tooltip(
                  message: l10n.removeAttachment,
                  child: InkWell(
                    key: Key('chat.draft.remove.${file.name}'),
                    onTap: enabled ? () => onRemove(i) : null,
                    customBorder: const CircleBorder(),
                    child: Container(
                      padding: const EdgeInsets.all(3),
                      decoration: BoxDecoration(
                        color: p.ink,
                        shape: BoxShape.circle,
                      ),
                      child: Icon(
                        Icons.close_rounded,
                        size: 14,
                        color: p.onInk,
                      ),
                    ),
                  ),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
