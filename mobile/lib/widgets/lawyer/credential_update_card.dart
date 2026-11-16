import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../models/practice_profile.dart';
import '../../services/core/api_exception.dart';
import '../../state/practice_profile_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../booking/booking_notice.dart';
import '../ui/app_button.dart';
import '../ui/app_chip.dart';
import '../ui/app_text_field.dart';
import '../ui/dialogs.dart';
import '../ui/form_banner.dart';
import '../ui/status_pill.dart';
import '../ui/titled_card.dart';
import 'credential_change_summary.dart';
import 'experience_row.dart';
import 'experience_sheet.dart';
import 'practice_documents_card.dart';
import 'practice_files.dart';

// Same limits as the backend's credential update DTO.
const _maxLicense = 50;
const _maxBar = 150;

// An approved lawyer's way to change what the admin vouched for, as the
// web's LawyerCredentialUpdateSection: a request (certificate number, bar
// association, documents, education / work entries) that only takes
// effect once an admin approves it. The page keys it by the request and
// its status, so the draft's fields refill whenever that changes.
class CredentialUpdateCard extends ConsumerStatefulWidget {
  const CredentialUpdateCard({super.key, required this.profile});

  final MyPracticeProfile profile;

  @override
  ConsumerState<CredentialUpdateCard> createState() =>
      _CredentialUpdateCardState();
}

class _CredentialUpdateCardState extends ConsumerState<CredentialUpdateCard> {
  late final TextEditingController _license;
  late final TextEditingController _bar;
  // Ticked at once, put back if saving fails.
  late Set<int> _replaced;
  late Set<int> _removed;
  var _uploadType = LawyerDocumentType.license;
  // What is running ('start', 'upload', 'replace-3'...), one at a time.
  String? _busy;
  String? _error;

  CredentialUpdate? get _update => widget.profile.credentialUpdate;
  MyPracticeProfileController get _controller =>
      ref.read(myPracticeProfileProvider.notifier);

  @override
  void initState() {
    super.initState();
    final update = _update;
    _license = TextEditingController(
      text: update?.proposed.licenseNumber ?? '',
    );
    _bar = TextEditingController(text: update?.proposed.barAssociation ?? '');
    _replaced = {for (final d in update?.supersededDocuments ?? []) d.id};
    _removed = {for (final e in update?.supersededExperiences ?? []) e.id};
  }

  @override
  void dispose() {
    _license.dispose();
    _bar.dispose();
    super.dispose();
  }

  static String? _value(TextEditingController controller, int max) {
    final text = controller.text.trim();
    if (text.isEmpty) return null;
    return text.length > max ? text.substring(0, max) : text;
  }

  Credentials get _fields => (
    licenseNumber: _value(_license, _maxLicense),
    barAssociation: _value(_bar, _maxBar),
  );

  bool get _fieldsDirty {
    final update = _update;
    if (update == null || !update.isDraft) return false;
    return _fields != update.proposed;
  }

  Future<void> _run(String key, Future<void> Function() action) async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _busy = key;
      _error = null;
    });
    try {
      await action();
    } on ApiException catch (error) {
      if (mounted) {
        setState(
          () => _error = error.message ?? l10n.credentialUpdateActionError,
        );
      }
    } finally {
      if (mounted) setState(() => _busy = null);
    }
  }

  Future<void> _toggleReplace(LawyerDocument document, bool replace) {
    final previous = _replaced;
    final next = {...previous};
    replace ? next.add(document.id) : next.remove(document.id);
    setState(() => _replaced = next);
    return _run('replace-${document.id}', () async {
      try {
        await _controller.setReplacedDocuments(next.toList());
      } on ApiException {
        if (mounted) setState(() => _replaced = previous);
        rethrow;
      }
    });
  }

  Future<void> _toggleRemove(LawyerExperience experience, bool remove) {
    final previous = _removed;
    final next = {...previous};
    remove ? next.add(experience.id) : next.remove(experience.id);
    setState(() => _removed = next);
    return _run('remove-${experience.id}', () async {
      try {
        await _controller.setRemovedExperiences(next.toList());
      } on ApiException {
        if (mounted) setState(() => _removed = previous);
        rethrow;
      }
    });
  }

  // A new entry, or a new version of `replacing` (its old entry is then
  // ticked for removal).
  Future<void> _propose(LawyerExperience? replacing) async {
    final l10n = AppLocalizations.of(context);
    final saved = await ExperienceSheet(
      experience: replacing,
      title: replacing == null
          ? l10n.credentialUpdateAddExperience
          : l10n.credentialUpdateEditExperienceTitle,
      description: l10n.credentialUpdateExperienceFormHint,
      onSave: (input) =>
          _controller.proposeExperience(input, replacing: replacing),
    ).show(context);
    if (saved && replacing != null && mounted) {
      setState(() => _removed = {..._removed, replacing.id});
    }
  }

  Future<void> _upload() async {
    final file = await pickPracticeFile(context, ref);
    if (file == null || !mounted) return;
    final type = _uploadType;
    await _run(
      'upload',
      () => _controller.uploadCredentialDocument(type, file),
    );
  }

  Future<void> _cancel() async {
    final l10n = AppLocalizations.of(context);
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.credentialUpdateCancelTitle,
      message: l10n.credentialUpdateCancelBody,
      confirmLabel: l10n.credentialUpdateCancel,
      cancelLabel: l10n.bookingBack,
      destructive: true,
    );
    if (confirmed && mounted) {
      await _run('cancel', _controller.cancelCredentialUpdate);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final profile = widget.profile;
    final update = _update;
    final idle = _busy == null;
    return TitledCard(
      key: const Key('practice.credentialUpdate'),
      title: l10n.credentialUpdateTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(l10n.credentialUpdateSubtitle, style: theme.textTheme.bodySmall),
          if (profile.permissions.canRequestCredentialUpdate) ...[
            const SizedBox(height: Space.sm),
            AppButton(
              key: const Key('credential.start'),
              label: l10n.credentialUpdateStart,
              icon: Icons.note_add_outlined,
              variant: AppButtonVariant.outline,
              loading: _busy == 'start',
              onPressed: idle
                  ? () => _run('start', _controller.startCredentialUpdate)
                  : null,
            ),
          ],
          if (_error != null) ...[
            const SizedBox(height: Space.sm),
            FormBanner.error(_error!, key: const Key('credential.error')),
          ],
          if (update?.status == CredentialUpdateStatus.rejected) ...[
            const SizedBox(height: Space.sm),
            FormBanner.error(
              l10n.credentialUpdateLastRejected(update!.reason ?? '-'),
              key: const Key('credential.lastRejected'),
            ),
          ],
          if (update?.status == CredentialUpdateStatus.approved) ...[
            const SizedBox(height: Space.sm),
            FormBanner.success(
              l10n.credentialUpdateLastApproved(
                update!.reviewedAt == null
                    ? '-'
                    : formatDateTime(update.reviewedAt!),
              ),
              key: const Key('credential.lastApproved'),
            ),
            CredentialChangeSummary(update: update),
          ],
          if (update != null && update.isPending) ...[
            const SizedBox(height: Space.sm),
            BookingNotice(
              key: const Key('credential.pending'),
              tone: NoticeTone.warning,
              message: l10n.credentialUpdatePending(
                update.submittedAt == null
                    ? '-'
                    : formatDateTime(update.submittedAt!),
              ),
            ),
            CredentialChangeSummary(update: update),
            const SizedBox(height: Space.md),
            AppButton(
              key: const Key('credential.cancel'),
              label: l10n.credentialUpdateCancel,
              variant: AppButtonVariant.outline,
              loading: _busy == 'cancel',
              onPressed: idle ? _cancel : null,
            ),
          ],
          if (update != null && update.isDraft) ..._draft(update),
        ],
      ),
    );
  }

  List<Widget> _draft(CredentialUpdate update) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final profile = widget.profile;
    final idle = _busy == null;
    final canSubmit =
        (update.hasChanges || _fieldsDirty) &&
        update.missingRequirements.isEmpty;
    Widget heading(String text, [String? hint]) => Padding(
      padding: const EdgeInsets.only(top: Space.lg),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(text, style: theme.textTheme.titleSmall),
          if (hint != null) Text(hint, style: theme.textTheme.bodySmall),
        ],
      ),
    );
    Widget current(String? value) => Padding(
      padding: const EdgeInsets.only(top: Space.xxs),
      child: Text(
        l10n.credentialUpdateCurrentValue(value ?? '-'),
        style: theme.textTheme.bodySmall,
      ),
    );
    final newBadge = StatusPill(
      label: l10n.credentialUpdateNewBadge,
      tone: StatusTone.success,
    );
    return [
      const SizedBox(height: Space.md),
      AppTextField(
        controller: _license,
        fieldKey: const Key('credential.licenseNumber'),
        label: l10n.credentialUpdateNewLicense,
        readOnly: !idle,
        onChanged: (_) => setState(() {}),
      ),
      current(profile.licenseNumber),
      const SizedBox(height: Space.md),
      AppTextField(
        controller: _bar,
        fieldKey: const Key('credential.barAssociation'),
        label: l10n.credentialUpdateNewBar,
        readOnly: !idle,
        textCapitalization: TextCapitalization.sentences,
        onChanged: (_) => setState(() {}),
      ),
      current(profile.barAssociation),
      if (_fieldsDirty) ...[
        const SizedBox(height: Space.sm),
        Align(
          alignment: Alignment.centerRight,
          child: AppButton(
            key: const Key('credential.saveFields'),
            label: l10n.credentialUpdateSaveFields,
            variant: AppButtonVariant.outline,
            compact: true,
            expand: false,
            loading: _busy == 'fields',
            onPressed: idle
                ? () =>
                      _run('fields', () => _controller.saveCredentials(_fields))
                : null,
          ),
        ),
      ],
      heading(
        l10n.credentialUpdateCurrentExperiences,
        l10n.credentialUpdateExperienceHint,
      ),
      for (final experience in profile.experiences)
        ExperienceRow(
          key: Key('credential.experience.${experience.id}'),
          experience: experience,
          trailing: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              IconButton(
                key: Key('credential.experience.${experience.id}.edit'),
                tooltip: l10n.practiceExperienceEdit,
                icon: const Icon(Icons.edit_outlined, size: 20),
                onPressed: idle && !_removed.contains(experience.id)
                    ? () => _propose(experience)
                    : null,
              ),
              _Tick(
                key: Key('credential.experience.${experience.id}.remove'),
                label: l10n.credentialUpdateRemove,
                value: _removed.contains(experience.id),
                onChanged: idle
                    ? (value) => _toggleRemove(experience, value)
                    : null,
              ),
            ],
          ),
        ),
      for (final experience in update.newExperiences)
        ExperienceRow(
          key: Key('credential.newExperience.${experience.id}'),
          experience: experience,
          trailing: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              newBadge,
              IconButton(
                key: Key('credential.newExperience.${experience.id}.delete'),
                tooltip: l10n.practiceExperienceDelete,
                icon: Icon(
                  Icons.delete_outline_rounded,
                  size: 20,
                  color: p.brand,
                ),
                onPressed: idle
                    ? () => _run(
                        'delete-experience-${experience.id}',
                        () => _controller.deleteCredentialExperience(
                          experience.id,
                        ),
                      )
                    : null,
              ),
            ],
          ),
        ),
      const SizedBox(height: Space.xs),
      AppButton(
        key: const Key('credential.addExperience'),
        label: l10n.credentialUpdateAddExperience,
        icon: Icons.add_rounded,
        variant: AppButtonVariant.outline,
        compact: true,
        onPressed: idle ? () => _propose(null) : null,
      ),
      heading(
        l10n.credentialUpdateCurrentDocuments,
        l10n.credentialUpdateReplaceHint,
      ),
      for (final document in profile.documents)
        Row(
          key: Key('credential.document.${document.id}'),
          children: [
            Expanded(
              child: DocumentTile(
                document: document,
                title: document.type.label(l10n),
                subtitle: document.fileName,
              ),
            ),
            const SizedBox(width: Space.xs),
            Padding(
              padding: const EdgeInsets.only(top: Space.xs),
              child: _Tick(
                key: Key('credential.document.${document.id}.replace'),
                label: l10n.credentialUpdateReplace,
                value: _replaced.contains(document.id),
                onChanged: idle
                    ? (value) => _toggleReplace(document, value)
                    : null,
              ),
            ),
          ],
        ),
      heading(l10n.credentialUpdateNewDocuments),
      for (final document in update.newDocuments)
        DocumentTile(
          key: Key('credential.newDocument.${document.id}'),
          document: document,
          title: document.type.label(l10n),
          subtitle: '${document.fileName} · ${formatFileSize(document.size)}',
          badge: newBadge,
          onDelete: idle
              ? () => _run(
                  'delete-${document.id}',
                  () => _controller.deleteCredentialDocument(document.id),
                )
              : null,
        ),
      const SizedBox(height: Space.sm),
      Text(l10n.credentialUpdateDocumentType, style: theme.textTheme.bodySmall),
      const SizedBox(height: Space.xxs),
      Wrap(
        spacing: Space.xs,
        runSpacing: Space.xs,
        children: [
          for (final type in LawyerDocumentType.values)
            AppChip(
              key: Key('credential.uploadType.${type.wire}'),
              label: type.label(l10n),
              selected: _uploadType == type,
              onTap: () => setState(() => _uploadType = type),
            ),
        ],
      ),
      const SizedBox(height: Space.sm),
      AppButton(
        key: const Key('credential.upload'),
        label: l10n.credentialUpdateUploadNew,
        icon: Icons.upload_rounded,
        variant: AppButtonVariant.outline,
        compact: true,
        loading: _busy == 'upload',
        onPressed: idle ? _upload : null,
      ),
      if (update.missingRequirements.isNotEmpty) ...[
        const SizedBox(height: Space.md),
        BookingNotice(
          key: const Key('credential.wouldMiss'),
          tone: NoticeTone.warning,
          message: l10n.credentialUpdateWouldMiss(
            requirementList(l10n, update.missingRequirements),
          ),
        ),
      ],
      const SizedBox(height: Space.lg),
      AppButton(
        key: const Key('credential.submit'),
        label: l10n.credentialUpdateSubmit,
        icon: Icons.send_rounded,
        variant: AppButtonVariant.brand,
        loading: _busy == 'submit',
        onPressed: idle && canSubmit
            ? () => _run(
                'submit',
                () => _controller.submitCredentialUpdate(
                  unsaved: _fieldsDirty ? _fields : null,
                ),
              )
            : null,
      ),
      const SizedBox(height: Space.xs),
      AppButton(
        key: const Key('credential.cancel'),
        label: l10n.credentialUpdateCancel,
        variant: AppButtonVariant.ghost,
        loading: _busy == 'cancel',
        onPressed: idle ? _cancel : null,
      ),
    ];
  }
}

// A checkbox with its label underneath, tappable as one ("Gỡ", "Thay thế").
class _Tick extends StatelessWidget {
  const _Tick({
    super.key,
    required this.label,
    required this.value,
    required this.onChanged,
  });

  final String label;
  final bool value;
  final ValueChanged<bool>? onChanged;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return InkWell(
      borderRadius: BorderRadius.circular(Radii.sm),
      onTap: onChanged == null ? null : () => onChanged!(!value),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 2),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox.square(
              dimension: 24,
              child: Checkbox(
                value: value,
                onChanged: onChanged == null
                    ? null
                    : (checked) => onChanged!(checked ?? false),
              ),
            ),
            Text(label, style: theme.textTheme.labelSmall),
          ],
        ),
      ),
    );
  }
}
