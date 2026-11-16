import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/practice_area.dart';
import '../../models/practice_profile.dart';
import '../../services/core/api_exception.dart';
import '../../state/practice_profile_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/app_chip.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';
import '../ui/titled_card.dart';

// Same limits as the backend's UpdateLawyerProfileDto.
const _maxBio = 3000;
const _maxAreas = 10;
const _maxYears = 70;
const _maxLicense = 50;
const _maxName = 150;
const _maxProvince = 100;

// The professional information, as the web's LawyerProfileForm. Locked
// while the review runs; the certificate number and bar association stay
// locked after approval (they change through a credential update). The
// page keys it by the review status, so the fields refill after a submit
// or an approval but keep unsaved edits when only documents change.
class PracticeInfoForm extends ConsumerStatefulWidget {
  const PracticeInfoForm({
    super.key,
    required this.profile,
    required this.practiceAreas,
  });

  final MyPracticeProfile profile;
  // The areas lawyers can pick (GET /practice-areas).
  final List<PracticeArea> practiceAreas;

  @override
  ConsumerState<PracticeInfoForm> createState() => _PracticeInfoFormState();
}

class _PracticeInfoFormState extends ConsumerState<PracticeInfoForm> {
  late final _license = TextEditingController();
  late final _bar = TextEditingController();
  late final _years = TextEditingController();
  late final _province = TextEditingController();
  late final _lawFirm = TextEditingController();
  late final _bio = TextEditingController();
  var _areaIds = <int>[];
  var _saving = false;
  String? _error;
  var _saved = false;

  @override
  void initState() {
    super.initState();
    _fill(widget.profile);
  }

  void _fill(MyPracticeProfile profile) {
    _license.text = profile.licenseNumber ?? '';
    _bar.text = profile.barAssociation ?? '';
    _years.text = profile.yearsOfExperience?.toString() ?? '';
    _province.text = profile.province ?? '';
    _lawFirm.text = profile.lawFirm ?? '';
    _bio.text = profile.bio ?? '';
    _areaIds = [for (final area in profile.practiceAreas) area.id];
  }

  @override
  void dispose() {
    for (final controller in [
      _license,
      _bar,
      _years,
      _province,
      _lawFirm,
      _bio,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  void _edited() {
    if (_saved || _error != null) {
      setState(() {
        _saved = false;
        _error = null;
      });
    }
  }

  void _toggleArea(int id) {
    setState(() {
      _saved = false;
      if (_areaIds.contains(id)) {
        _areaIds = [..._areaIds]..remove(id);
      } else if (_areaIds.length < _maxAreas) {
        _areaIds = [..._areaIds, id];
      }
    });
  }

  static String? _text(TextEditingController controller, int max) {
    final text = controller.text.trim();
    if (text.isEmpty) return null;
    return text.length > max ? text.substring(0, max) : text;
  }

  Future<void> _save() async {
    final l10n = AppLocalizations.of(context);
    // The fields are refilled from the answer: a focused one would bring
    // the keyboard back up.
    FocusScope.of(context).unfocus();
    final yearsText = _years.text.trim();
    final years = yearsText.isEmpty ? null : int.tryParse(yearsText);
    if (yearsText.isNotEmpty &&
        (years == null || years < 0 || years > _maxYears)) {
      setState(() => _error = l10n.practiceYearsInvalid);
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
      _saved = false;
    });
    final permissions = widget.profile.permissions;
    try {
      await ref
          .read(myPracticeProfileProvider.notifier)
          .saveInfo(
            PracticeInfoInput(
              bio: _text(_bio, _maxBio),
              yearsOfExperience: years,
              lawFirm: _text(_lawFirm, _maxName),
              province: _text(_province, _maxProvince),
              practiceAreaIds: _areaIds,
              sensitive: permissions.canEditSensitiveFields
                  ? (
                      licenseNumber: _text(_license, _maxLicense),
                      barAssociation: _text(_bar, _maxName),
                    )
                  : null,
            ),
          );
      if (!mounted) return;
      final saved = ref.read(myPracticeProfileProvider).value;
      setState(() {
        if (saved != null) _fill(saved);
        _saving = false;
        _saved = true;
      });
    } on ApiException catch (caught) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = caught.message ?? l10n.practiceSaveError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final profile = widget.profile;
    final permissions = profile.permissions;
    final locked = !permissions.canEditProfile || _saving;
    final sensitiveLocked = !permissions.canEditSensitiveFields || _saving;
    // A hidden area the lawyer had picked stays, so it can be unpicked.
    final areas = [
      ...widget.practiceAreas,
      for (final area in profile.practiceAreas)
        if (!widget.practiceAreas.any((option) => option.id == area.id)) area,
    ];
    const gap = SizedBox(height: Space.md);
    Widget field({
      required String key,
      required TextEditingController controller,
      required String label,
      required bool readOnly,
      String? hint,
      TextInputType? keyboardType,
      int maxLines = 1,
    }) => AppTextField(
      controller: controller,
      fieldKey: Key('practice.$key'),
      label: label,
      hint: hint,
      readOnly: readOnly,
      clearable: !readOnly,
      keyboardType: keyboardType,
      maxLines: maxLines,
      textCapitalization: keyboardType == null
          ? TextCapitalization.sentences
          : TextCapitalization.none,
      textInputAction: maxLines > 1
          ? TextInputAction.newline
          : TextInputAction.next,
      onChanged: (_) => _edited(),
    );
    return TitledCard(
      key: const Key('practice.info'),
      title: l10n.practiceInfoTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            permissions.canEditProfile
                ? l10n.practiceInfoSubtitle
                : l10n.practiceInfoLocked,
            style: theme.textTheme.bodySmall,
          ),
          gap,
          field(
            key: 'licenseNumber',
            controller: _license,
            label: l10n.practiceLicenseNumber,
            hint: '12345/TP/LS-CCHN',
            readOnly: sensitiveLocked,
            keyboardType: TextInputType.text,
          ),
          gap,
          field(
            key: 'barAssociation',
            controller: _bar,
            label: l10n.barAssociation,
            hint: l10n.practiceBarAssociationHint,
            readOnly: sensitiveLocked,
          ),
          if (permissions.canEditProfile &&
              !permissions.canEditSensitiveFields) ...[
            const SizedBox(height: Space.xs),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.lock_outline, size: 16, color: p.textSecondary),
                const SizedBox(width: Space.xxs),
                Expanded(
                  child: Text(
                    l10n.practiceSensitiveLocked,
                    key: const Key('practice.sensitiveLocked'),
                    style: theme.textTheme.bodySmall,
                  ),
                ),
              ],
            ),
          ],
          gap,
          field(
            key: 'years',
            controller: _years,
            label: l10n.practiceYears,
            readOnly: locked,
            keyboardType: TextInputType.number,
          ),
          gap,
          field(
            key: 'province',
            controller: _province,
            label: l10n.practiceProvince,
            hint: l10n.practiceProvinceHint,
            readOnly: locked,
          ),
          gap,
          field(
            key: 'lawFirm',
            controller: _lawFirm,
            label: l10n.practiceLawFirm,
            hint: l10n.practiceLawFirmHint,
            readOnly: locked,
          ),
          gap,
          field(
            key: 'bio',
            controller: _bio,
            label: l10n.practiceBio,
            hint: l10n.practiceBioHint,
            readOnly: locked,
            keyboardType: TextInputType.multiline,
            maxLines: 5,
          ),
          const SizedBox(height: Space.xxs),
          ListenableBuilder(
            listenable: _bio,
            builder: (_, _) => Text(
              l10n.practiceBioCount(_bio.text.length, _maxBio),
              textAlign: TextAlign.end,
              style: theme.textTheme.bodySmall?.copyWith(
                color: _bio.text.length > _maxBio ? p.brand : null,
              ),
            ),
          ),
          gap,
          Text(l10n.practiceAreasLabel, style: theme.textTheme.titleSmall),
          Text(
            l10n.practiceAreasHint(_maxAreas),
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: Space.xs),
          IgnorePointer(
            ignoring: locked,
            child: Opacity(
              opacity: locked ? 0.6 : 1,
              child: Wrap(
                spacing: Space.xs,
                runSpacing: Space.xs,
                children: [
                  for (final area in areas)
                    AppChip(
                      key: Key('practice.area.${area.id}'),
                      label: area.label(l10n.localeName),
                      selected: _areaIds.contains(area.id),
                      onTap: () => _toggleArea(area.id),
                    ),
                ],
              ),
            ),
          ),
          if (permissions.canEditProfile) ...[
            gap,
            if (_error != null) ...[
              FormBanner.error(_error!, key: const Key('practice.infoError')),
              const SizedBox(height: Space.xs),
            ],
            if (_saved) ...[
              FormBanner.success(
                l10n.practiceSaved,
                key: const Key('practice.infoSaved'),
              ),
              const SizedBox(height: Space.xs),
            ],
            AppButton(
              key: const Key('practice.save'),
              label: l10n.practiceSave,
              icon: Icons.save_outlined,
              variant: AppButtonVariant.brand,
              loading: _saving,
              onPressed: _save,
            ),
          ],
        ],
      ),
    );
  }
}
