import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/composer_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// The files attached to the question being written: a thumbnail or file
// chip each, with upload progress, the error and "try again", and remove.
class ComposerAttachments extends ConsumerWidget {
  const ComposerAttachments({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final attachments = ref.watch(composerProvider);
    if (attachments.isEmpty) return const SizedBox.shrink();
    return SizedBox(
      height: 76,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.only(bottom: Space.xs),
        itemCount: attachments.length,
        separatorBuilder: (_, _) => const SizedBox(width: Space.xs),
        itemBuilder: (context, i) =>
            _AttachmentChip(attachment: attachments[i]),
      ),
    );
  }
}

class _AttachmentChip extends ConsumerWidget {
  const _AttachmentChip({required this.attachment});

  final ComposerAttachment attachment;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final controller = ref.read(composerProvider.notifier);
    final failed = attachment.status == AttachmentStatus.failed;
    final uploading = attachment.status == AttachmentStatus.uploading;
    return Stack(
      clipBehavior: Clip.none,
      children: [
        Container(
          key: Key('attachment.${attachment.fileName}'),
          width: attachment.isImage ? 68 : 190,
          height: 68,
          clipBehavior: Clip.antiAlias,
          decoration: BoxDecoration(
            color: p.surfaceMuted,
            borderRadius: BorderRadius.circular(Radii.sm),
            border: Border.all(color: failed ? p.brand : p.border),
          ),
          child: attachment.isImage
              ? Image.memory(attachment.bytes, fit: BoxFit.cover)
              : Padding(
                  padding: const EdgeInsets.all(Space.xs),
                  child: Row(
                    children: [
                      Icon(Icons.description_outlined, color: p.brand),
                      const SizedBox(width: 6),
                      Expanded(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              attachment.fileName,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.labelMedium,
                            ),
                            Text(
                              failed
                                  ? (attachment.error?.isNotEmpty ?? false
                                        ? attachment.error!
                                        : l10n.attachmentUploadError)
                                  : uploading
                                  ? l10n.attachmentUploading
                                  : attachment.readError ??
                                        l10n.attachmentReady,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: theme.textTheme.labelSmall?.copyWith(
                                color: failed || attachment.readError != null
                                    ? p.brand
                                    : null,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
        ),
        if (uploading)
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                color: Colors.black26,
                borderRadius: BorderRadius.circular(Radii.sm),
              ),
              alignment: Alignment.center,
              child: SizedBox.square(
                dimension: 24,
                child: CircularProgressIndicator(
                  value: attachment.progress > 0 ? attachment.progress : null,
                  strokeWidth: 2.5,
                  color: Colors.white,
                ),
              ),
            ),
          ),
        if (failed && attachment.isImage)
          Positioned.fill(
            child: Container(
              decoration: BoxDecoration(
                color: Colors.black38,
                borderRadius: BorderRadius.circular(Radii.sm),
              ),
              child: const Icon(
                Icons.error_outline_rounded,
                color: Colors.white,
              ),
            ),
          ),
        Positioned(
          top: -6,
          right: -6,
          child: Row(
            children: [
              if (failed)
                _MiniButton(
                  key: Key('attachment.retry.${attachment.fileName}'),
                  icon: Icons.refresh_rounded,
                  tooltip: l10n.retry,
                  onTap: () => controller.retry(attachment.localId),
                ),
              _MiniButton(
                key: Key('attachment.remove.${attachment.fileName}'),
                icon: Icons.close_rounded,
                tooltip: l10n.removeAttachment,
                onTap: () => controller.remove(attachment.localId),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

class _MiniButton extends StatelessWidget {
  const _MiniButton({
    super.key,
    required this.icon,
    required this.tooltip,
    required this.onTap,
  });

  final IconData icon;
  final String tooltip;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        customBorder: const CircleBorder(),
        child: Container(
          margin: const EdgeInsets.only(left: 4),
          padding: const EdgeInsets.all(3),
          decoration: BoxDecoration(color: p.ink, shape: BoxShape.circle),
          child: Icon(icon, size: 14, color: p.onInk),
        ),
      ),
    );
  }
}
