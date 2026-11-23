import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../services/core/api_exception.dart';
import '../../services/file_opener.dart';
import '../../state/assistant_extras.dart';
import '../../state/assistant_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/dialogs.dart';

// The files and images sent with a question: image thumbnails (tap for
// full screen) and file chips (downloaded, then shown in the phone's
// viewer — Quick Look on iOS).
class SentAttachments extends StatelessWidget {
  const SentAttachments({super.key, required this.attachments});

  final List<ChatAttachment> attachments;

  @override
  Widget build(BuildContext context) => Wrap(
    alignment: WrapAlignment.end,
    spacing: 6,
    runSpacing: 6,
    children: [
      for (final a in attachments)
        a.isImage ? _SentImage(attachment: a) : _SentFile(attachment: a),
    ],
  );
}

class _SentImage extends ConsumerWidget {
  const _SentImage({required this.attachment});

  final ChatAttachment attachment;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final p = context.palette;
    final bytes = ref
        .watch(attachmentBytesProvider(attachment.objectKey))
        .value;
    return GestureDetector(
      key: Key('sent.${attachment.fileName}'),
      onTap: bytes == null
          ? null
          : () => showDialog<void>(
              context: context,
              useRootNavigator: true,
              builder: (context) => Dialog.fullscreen(
                backgroundColor: Colors.black,
                child: Stack(
                  children: [
                    InteractiveViewer(
                      child: Center(child: Image.memory(bytes)),
                    ),
                    SafeArea(
                      child: IconButton(
                        color: Colors.white,
                        tooltip: MaterialLocalizations.of(context)
                            .closeButtonTooltip,
                        onPressed: () => Navigator.pop(context),
                        icon: const Icon(Icons.close_rounded),
                      ),
                    ),
                  ],
                ),
              ),
            ),
      child: Container(
        width: 96,
        height: 96,
        clipBehavior: Clip.antiAlias,
        decoration: BoxDecoration(
          color: p.surfaceMuted,
          borderRadius: BorderRadius.circular(Radii.sm),
        ),
        child: bytes == null
            ? Icon(Icons.image_outlined, color: p.textSecondary)
            : Image.memory(bytes, fit: BoxFit.cover),
      ),
    );
  }
}

class _SentFile extends ConsumerStatefulWidget {
  const _SentFile({required this.attachment});

  final ChatAttachment attachment;

  @override
  ConsumerState<_SentFile> createState() => _SentFileState();
}

class _SentFileState extends ConsumerState<_SentFile> {
  bool _opening = false;

  Future<void> _open() async {
    final l10n = AppLocalizations.of(context);
    setState(() => _opening = true);
    try {
      final file = await ref
          .read(chatServiceProvider)
          .attachmentContent(widget.attachment);
      await ref.read(fileOpenerProvider).open(file.bytes, file.fileName);
    } on ApiException catch (error) {
      if (mounted) {
        showToast(context, error.message ?? l10n.attachmentOpenError);
      }
    } on Object {
      if (mounted) showToast(context, l10n.attachmentOpenError);
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    return Material(
      color: p.brandSoft,
      shape: const StadiumBorder(),
      child: InkWell(
        key: Key('sent.${widget.attachment.fileName}'),
        customBorder: const StadiumBorder(),
        onTap: _opening ? null : _open,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              _opening
                  ? SizedBox.square(
                      dimension: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: p.brand,
                      ),
                    )
                  : Icon(Icons.description_outlined, size: 18, color: p.brand),
              const SizedBox(width: 6),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 200),
                child: Text(
                  widget.attachment.fileName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.labelMedium,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
