import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

enum AttachSource { documents, images, camera }

// Where to attach from: documents (PDF, DOCX, TXT), photos, the camera.
class AttachSheet extends StatelessWidget {
  const AttachSheet({super.key, this.imagesOnly = false, this.documentsHint});

  // Photos and the camera only (the avatar).
  final bool imagesOnly;
  // What documents may be picked, when not the assistant's PDF/DOCX/TXT
  // (chat takes PDF only).
  final String? documentsHint;

  static Future<AttachSource?> show(
    BuildContext context, {
    bool imagesOnly = false,
    String? documentsHint,
  }) => showModalBottomSheet<AttachSource>(
    context: context,
    useRootNavigator: true,
    builder: (_) =>
        AttachSheet(imagesOnly: imagesOnly, documentsHint: documentsHint),
  );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    Widget option(
      AttachSource source,
      IconData icon,
      String title,
      String hint,
    ) => ListTile(
      key: Key('attach.${source.name}'),
      contentPadding: const EdgeInsets.symmetric(horizontal: Space.page),
      leading: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(
          color: p.brandSoft,
          borderRadius: BorderRadius.circular(Radii.sm),
        ),
        child: Icon(icon, color: p.brand),
      ),
      title: Text(title),
      subtitle: Text(hint),
      onTap: () => Navigator.pop(context, source),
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
              imagesOnly ? l10n.changeAvatar : l10n.attach,
              style: Theme.of(context).textTheme.headlineSmall,
            ),
          ),
          if (!imagesOnly)
            option(
              AttachSource.documents,
              Icons.description_outlined,
              l10n.attachFile,
              documentsHint ?? l10n.attachFileHint,
            ),
          option(
            AttachSource.images,
            Icons.photo_library_outlined,
            imagesOnly ? l10n.chooseFromGallery : l10n.attachImage,
            imagesOnly ? l10n.avatarHint : l10n.attachImageHint,
          ),
          option(
            AttachSource.camera,
            Icons.photo_camera_outlined,
            l10n.takePhoto,
            imagesOnly ? l10n.avatarHint : l10n.attachImageHint,
          ),
          const SizedBox(height: Space.sm),
        ],
      ),
    );
  }
}
