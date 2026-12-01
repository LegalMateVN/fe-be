import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/practice_profile.dart';
import '../../services/core/api_exception.dart';
import '../../state/practice_profile_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/dialogs.dart';
import '../ui/status_pill.dart';
import '../ui/titled_card.dart';
import 'practice_files.dart';

// The credential documents, as the web's LawyerDocumentSection: one row
// per type (the certificate and the bar card are required), upload while
// the profile is a draft or rejected, view, delete; documents an approved
// credential update replaced stay listed underneath.
class PracticeDocumentsCard extends ConsumerStatefulWidget {
  const PracticeDocumentsCard({super.key, required this.profile});

  final MyPracticeProfile profile;

  @override
  ConsumerState<PracticeDocumentsCard> createState() =>
      _PracticeDocumentsCardState();
}

class _PracticeDocumentsCardState extends ConsumerState<PracticeDocumentsCard> {
  LawyerDocumentType? _uploading;

  MyPracticeProfileController get _controller =>
      ref.read(myPracticeProfileProvider.notifier);

  Future<void> _upload(LawyerDocumentType type) async {
    final l10n = AppLocalizations.of(context);
    final file = await pickPracticeFile(context, ref);
    if (file == null || !mounted) return;
    setState(() => _uploading = type);
    try {
      await _controller.uploadDocument(type, file);
      if (mounted) showToast(context, l10n.practiceDocumentUploaded(file.name));
    } on ApiException catch (error) {
      if (mounted) {
        showToast(context, error.message ?? l10n.practiceDocumentUploadError);
      }
    } finally {
      if (mounted) setState(() => _uploading = null);
    }
  }

  Future<void> _delete(LawyerDocument document) async {
    final l10n = AppLocalizations.of(context);
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.practiceDocumentDeleteTitle,
      message: document.fileName,
      confirmLabel: l10n.practiceDocumentDelete,
      cancelLabel: l10n.cancel,
      destructive: true,
    );
    if (!confirmed || !mounted) return;
    try {
      await _controller.deleteDocument(document.id);
    } on ApiException catch (error) {
      if (mounted) {
        showToast(context, error.message ?? l10n.practiceDocumentDeleteError);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final profile = widget.profile;
    final canManage = profile.permissions.canManageDocuments;
    return TitledCard(
      key: const Key('practice.documents'),
      title: l10n.practiceDocumentsTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            canManage
                ? l10n.practiceDocumentsSubtitle
                : l10n.practiceDocumentsLocked,
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: Space.sm),
          for (final (i, type) in LawyerDocumentType.values.indexed) ...[
            if (i > 0) Divider(height: Space.md, color: p.border),
            Row(
              key: Key('practice.documentRow.${type.wire}'),
              children: [
                Expanded(
                  child: Wrap(
                    spacing: Space.xs,
                    runSpacing: 4,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(type.label(l10n), style: theme.textTheme.titleSmall),
                      if (type.required)
                        StatusPill(label: l10n.practiceDocumentRequired),
                    ],
                  ),
                ),
                if (canManage)
                  AppButton(
                    key: Key('practice.upload.${type.wire}'),
                    label: l10n.practiceDocumentUpload,
                    icon: Icons.upload_rounded,
                    variant: AppButtonVariant.outline,
                    compact: true,
                    expand: false,
                    loading: _uploading == type,
                    onPressed: _uploading == null ? () => _upload(type) : null,
                  ),
              ],
            ),
            for (final document in profile.documentsOf(type))
              DocumentTile(
                document: document,
                subtitle: l10n.practiceDocumentMeta(
                  formatFileSize(document.size),
                  formatDate(document.createdAt),
                ),
                onDelete: canManage ? () => _delete(document) : null,
              ),
          ],
          const SizedBox(height: Space.sm),
          Text(
            l10n.practiceDocumentFormatHint,
            style: theme.textTheme.bodySmall,
          ),
          if (profile.previousDocuments.isNotEmpty) ...[
            const SizedBox(height: Space.md),
            Divider(height: 1, color: p.border),
            const SizedBox(height: Space.sm),
            Text(
              l10n.practiceDocumentPreviousTitle,
              style: theme.textTheme.titleSmall,
            ),
            Text(
              l10n.practiceDocumentPreviousHint,
              style: theme.textTheme.bodySmall,
            ),
            for (final document in profile.previousDocuments)
              DocumentTile(
                key: Key('practice.previous.${document.id}'),
                document: document,
                title: document.type.label(l10n),
                subtitle: l10n.practiceDocumentReplacedOn(
                  document.fileName,
                  formatDate(document.supersededAt ?? document.createdAt),
                ),
                muted: true,
              ),
          ],
        ],
      ),
    );
  }
}

// One uploaded file: name (or `title`), size / date, view and an optional
// delete. Also used by the credential update and its change summary.
class DocumentTile extends ConsumerWidget {
  const DocumentTile({
    super.key,
    required this.document,
    required this.subtitle,
    this.title,
    this.onDelete,
    this.muted = false,
    this.badge,
  });

  final LawyerDocument document;
  final String subtitle;
  final String? title;
  final VoidCallback? onDelete;
  // Dashed-looking, greyed: no longer in effect.
  final bool muted;
  final Widget? badge;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Container(
      // The caller's key sits on the tile itself.
      key: key == null ? Key('practice.document.${document.id}') : null,
      margin: const EdgeInsets.only(top: Space.xs),
      padding: const EdgeInsets.only(left: Space.sm),
      decoration: BoxDecoration(
        color: muted ? null : p.surfaceMuted,
        border: muted ? Border.all(color: p.border) : null,
        borderRadius: BorderRadius.circular(Radii.sm),
      ),
      child: Row(
        children: [
          Icon(
            document.isImage
                ? Icons.image_outlined
                : Icons.picture_as_pdf_outlined,
            size: 20,
            color: p.textSecondary,
          ),
          const SizedBox(width: Space.xs),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: Space.xs),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (badge != null) ...[badge!, const SizedBox(height: 2)],
                  Text(
                    title ?? document.fileName,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                  Text(
                    subtitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ),
            ),
          ),
          IconButton(
            key: Key('practice.view.${document.id}'),
            tooltip: l10n.practiceDocumentView,
            icon: const Icon(Icons.visibility_outlined, size: 20),
            onPressed: () => openPracticeDocument(context, ref, document),
          ),
          if (onDelete != null)
            IconButton(
              key: Key('practice.deleteDocument.${document.id}'),
              tooltip: l10n.practiceDocumentDelete,
              icon: Icon(
                Icons.delete_outline_rounded,
                size: 20,
                color: p.brand,
              ),
              onPressed: onDelete,
            ),
        ],
      ),
    );
  }
}
