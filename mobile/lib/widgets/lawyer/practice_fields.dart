import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/practice_area.dart';
import '../../models/practice_profile.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_chip.dart';
import '../ui/app_text_field.dart';

// Same limits as the backend's UpdateLawyerProfileDto.
const _maxBio = 3000;
const _maxAreas = 10;
const _maxYears = 70;
const _maxLicense = 50;
const _maxName = 150;
const _maxProvince = 100;

// What the fields hold: the input to send, and whether the years typed are
// a number the backend takes (checked before sending).
typedef PracticeFieldsValue = ({PracticeInfoInput input, bool yearsValid});

// The fields of the practice profile, as the web's PracticeProfileFields:
// shared by the profile form (before the first approval) and the profile
// update request (after it). Starts from [initial]; key it to refill.
class PracticeFields extends StatefulWidget {
  const PracticeFields({
    super.key,
    required this.initial,
    required this.practiceAreas,
    required this.readOnly,
    required this.keyPrefix,
    required this.onChanged,
    this.current,
  });

  final ProfileValues initial;
  // The areas lawyers can pick (GET /practice-areas).
  final List<PracticeArea> practiceAreas;
  final bool readOnly;
  // 'practice' on the profile form, 'credential' in the update request.
  final String keyPrefix;
  final ValueChanged<PracticeFieldsValue> onChanged;
  // An update request: under each changed field, what it is now.
  final ProfileValues? current;

  @override
  State<PracticeFields> createState() => _PracticeFieldsState();
}

class _PracticeFieldsState extends State<PracticeFields> {
  late final _license = TextEditingController(
    text: widget.initial.licenseNumber,
  );
  late final _bar = TextEditingController(text: widget.initial.barAssociation);
  late final _years = TextEditingController(
    text: widget.initial.yearsOfExperience?.toString(),
  );
  late final _province = TextEditingController(text: widget.initial.province);
  late final _lawFirm = TextEditingController(text: widget.initial.lawFirm);
  late final _bio = TextEditingController(text: widget.initial.bio);
  late var _areaIds = [
    for (final area in widget.initial.practiceAreas) area.id,
  ];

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

  static String? _text(TextEditingController controller, int max) {
    final text = controller.text.trim();
    if (text.isEmpty) return null;
    return text.length > max ? text.substring(0, max) : text;
  }

  PracticeFieldsValue get _value {
    final yearsText = _years.text.trim();
    final years = yearsText.isEmpty ? null : int.tryParse(yearsText);
    return (
      input: PracticeInfoInput(
        bio: _text(_bio, _maxBio),
        yearsOfExperience: years,
        licenseNumber: _text(_license, _maxLicense),
        barAssociation: _text(_bar, _maxName),
        lawFirm: _text(_lawFirm, _maxName),
        province: _text(_province, _maxProvince),
        practiceAreaIds: _areaIds,
      ),
      yearsValid:
          yearsText.isEmpty ||
          (years != null && years >= 0 && years <= _maxYears),
    );
  }

  void _changed() {
    setState(() {});
    widget.onChanged(_value);
  }

  void _toggleArea(int id) {
    if (_areaIds.contains(id)) {
      _areaIds = [..._areaIds]..remove(id);
    } else if (_areaIds.length < _maxAreas) {
      _areaIds = [..._areaIds, id];
    }
    _changed();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final readOnly = widget.readOnly;
    final prefix = widget.keyPrefix;
    final current = widget.current;
    final input = _value.input;
    final language = l10n.localeName;
    // A hidden area already picked stays, so it can be unpicked.
    final areas = [
      ...widget.practiceAreas,
      for (final area in widget.initial.practiceAreas)
        if (!widget.practiceAreas.any((option) => option.id == area.id)) area,
    ];
    const gap = SizedBox(height: Space.md);

    // "Hiện tại: …" under a field the request changes.
    Widget? currentHint(String key, Object? now, Object? typed) =>
        current == null || now == typed
        ? null
        : Padding(
            padding: const EdgeInsets.only(top: Space.xxs),
            child: Text(
              l10n.credentialUpdateCurrentValue('${now ?? '-'}'),
              key: Key('$prefix.current.$key'),
              style: theme.textTheme.bodySmall,
            ),
          );

    List<Widget> field({
      required String key,
      required TextEditingController controller,
      required String label,
      String? hint,
      TextInputType? keyboardType,
      int maxLines = 1,
      Widget? below,
    }) => [
      AppTextField(
        controller: controller,
        fieldKey: Key('$prefix.$key'),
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
        onChanged: (_) => _changed(),
      ),
      ?below,
      gap,
    ];

    final currentIds = {
      for (final area in current?.practiceAreas ?? []) area.id,
    };
    final areasChanged =
        current != null &&
        !(currentIds.length == _areaIds.toSet().length &&
            currentIds.containsAll(_areaIds));

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ...field(
          key: 'licenseNumber',
          controller: _license,
          label: l10n.practiceLicenseNumber,
          hint: '12345/TP/LS-CCHN',
          keyboardType: TextInputType.text,
          below: currentHint(
            'licenseNumber',
            current?.licenseNumber,
            input.licenseNumber,
          ),
        ),
        ...field(
          key: 'barAssociation',
          controller: _bar,
          label: l10n.barAssociation,
          hint: l10n.practiceBarAssociationHint,
          below: currentHint(
            'barAssociation',
            current?.barAssociation,
            input.barAssociation,
          ),
        ),
        ...field(
          key: 'years',
          controller: _years,
          label: l10n.practiceYears,
          keyboardType: TextInputType.number,
          below: currentHint(
            'years',
            current?.yearsOfExperience,
            input.yearsOfExperience,
          ),
        ),
        ...field(
          key: 'province',
          controller: _province,
          label: l10n.practiceProvince,
          hint: l10n.practiceProvinceHint,
          below: currentHint('province', current?.province, input.province),
        ),
        ...field(
          key: 'lawFirm',
          controller: _lawFirm,
          label: l10n.practiceLawFirm,
          hint: l10n.practiceLawFirmHint,
          below: currentHint('lawFirm', current?.lawFirm, input.lawFirm),
        ),
        AppTextField(
          controller: _bio,
          fieldKey: Key('$prefix.bio'),
          label: l10n.practiceBio,
          hint: l10n.practiceBioHint,
          readOnly: readOnly,
          clearable: !readOnly,
          keyboardType: TextInputType.multiline,
          maxLines: 5,
          textCapitalization: TextCapitalization.sentences,
          textInputAction: TextInputAction.newline,
          onChanged: (_) => _changed(),
        ),
        const SizedBox(height: Space.xxs),
        Text(
          l10n.practiceBioCount(_bio.text.length, _maxBio),
          textAlign: TextAlign.end,
          style: theme.textTheme.bodySmall?.copyWith(
            color: _bio.text.length > _maxBio ? p.brand : null,
          ),
        ),
        if (current != null && current.bio != input.bio)
          Text(
            l10n.credentialUpdateBioChanged,
            key: Key('$prefix.current.bio'),
            style: theme.textTheme.bodySmall,
          ),
        gap,
        Text(l10n.practiceAreasLabel, style: theme.textTheme.titleSmall),
        Text(
          l10n.practiceAreasHint(_maxAreas),
          style: theme.textTheme.bodySmall,
        ),
        const SizedBox(height: Space.xs),
        IgnorePointer(
          ignoring: readOnly,
          child: Opacity(
            opacity: readOnly ? 0.6 : 1,
            child: Wrap(
              spacing: Space.xs,
              runSpacing: Space.xs,
              children: [
                for (final area in areas)
                  AppChip(
                    key: Key('$prefix.area.${area.id}'),
                    label: area.label(language),
                    selected: _areaIds.contains(area.id),
                    onTap: () => _toggleArea(area.id),
                  ),
              ],
            ),
          ),
        ),
        if (areasChanged)
          Padding(
            padding: const EdgeInsets.only(top: Space.xxs),
            child: Text(
              l10n.credentialUpdateCurrentValue(
                current.practiceAreas.isEmpty
                    ? '-'
                    : [
                        for (final area in current.practiceAreas)
                          area.label(language),
                      ].join(', '),
              ),
              key: Key('$prefix.current.areas'),
              style: theme.textTheme.bodySmall,
            ),
          ),
      ],
    );
  }
}
