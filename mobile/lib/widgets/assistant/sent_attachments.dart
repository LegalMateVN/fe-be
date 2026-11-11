import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../state/assistant_extras.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/dialogs.dart';

// The files and images sent with a question: image thumbnails (tap for
// full screen) and file chips (open in the phone's viewer).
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
    final url = ref.watch(attachmentUrlProvider(attachment.objectKey)).value;
    return GestureDetector(
      key: Key('sent.${attachment.fileName}'),
      onTap: url == null
          ? null
          : () => showDialog<void>(
              context: context,
              useRootNavigator: true,
              builder: (context) => Dialog.fullscreen(
                backgroundColor: Colors.black,
                child: Stack(
                  children: [
                    InteractiveViewer(child: Center(child: Image.network(url))),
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
        child: url == null
            ? Icon(Icons.image_outlined, color: p.textSecondary)
            : Image.network(url, fit: BoxFit.cover),
      ),
    );
  }
}

class _SentFile extends ConsumerWidget {
  const _SentFile({required this.attachment});

  final ChatAttachment attachment;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return Material(
      color: p.brandSoft,
      shape: const StadiumBorder(),
      child: InkWell(
        key: Key('sent.${attachment.fileName}'),
        customBorder: const StadiumBorder(),
        onTap: () async {
          try {
            final url = await ref.read(
              attachmentUrlProvider(attachment.objectKey).future,
            );
            await launchUrl(
              Uri.parse(url),
              mode: LaunchMode.externalApplication,
            );
          } on Object {
            if (context.mounted) showToast(context, l10n.attachmentOpenError);
          }
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.description_outlined, size: 18, color: p.brand),
              const SizedBox(width: 6),
              ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 200),
                child: Text(
                  attachment.fileName,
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
