import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../models/practice_profile.dart';
import '../../services/core/api_exception.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_button.dart';
import '../ui/app_chip.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';

// Same limits as the backend's experience DTO.
const _maxTitle = 150;
const _maxAddress = 255;

// Adds or edits one education / work entry, as the web's
// ExperienceFormDialog: straight on the profile before the first approval,
// inside a credential update request after it. True once `onSave` went
// through; a refusal stays on the sheet.
class ExperienceSheet extends StatefulWidget {
  const ExperienceSheet({
    super.key,
    required this.title,
    required this.description,
    required this.onSave,
    this.experience,
  });

  final String title;
  final String description;
  final Future<void> Function(ExperienceInput input) onSave;
  // The entry whose values fill the form, or null to add one.
  final LawyerExperience? experience;

  Future<bool> show(BuildContext context) async =>
      await showModalBottomSheet<bool>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        builder: (_) => this,
      ) ??
      false;

  @override
  State<ExperienceSheet> createState() => _ExperienceSheetState();
}

class _ExperienceSheetState extends State<ExperienceSheet> {
  late ExperienceType _type;
  late final TextEditingController _title;
  late final TextEditingController _organization;
  late final TextEditingController _address;
  // yyyy-MM-dd, or null.
  String? _from;
  String? _to;
  final _fromText = TextEditingController();
  final _toText = TextEditingController();
  var _saving = false;
  String? _error;

  static final _wire = DateFormat('yyyy-MM-dd');

  @override
  void initState() {
    super.initState();
    final e = widget.experience;
    _type = e?.type ?? ExperienceType.education;
    _title = TextEditingController(text: e?.title ?? '');
    _organization = TextEditingController(text: e?.organization ?? '');
    _address = TextEditingController(text: e?.address ?? '');
    _setFrom(e?.fromDate);
    _setTo(e?.toDate);
  }

  @override
  void dispose() {
    for (final controller in [
      _title,
      _organization,
      _address,
      _fromText,
      _toText,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  static String _shown(String? iso) {
    final date = iso == null ? null : DateTime.tryParse(iso);
    return date == null ? '' : formatDate(date);
  }

  void _setFrom(String? iso) {
    _from = iso;
    _fromText.text = _shown(iso);
  }

  void _setTo(String? iso) {
    _to = iso;
    _toText.text = _shown(iso);
  }

  Future<void> _pick({required bool from}) async {
    final current = DateTime.tryParse((from ? _from : _to) ?? '');
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: current ?? now,
      firstDate: DateTime(1950),
      lastDate: DateTime(now.year + 10, 12, 31),
    );
    if (picked == null || !mounted) return;
    setState(() {
      final iso = _wire.format(picked);
      from ? _setFrom(iso) : _setTo(iso);
      _error = null;
    });
  }

  static String _limit(String text, int max) =>
      text.length > max ? text.substring(0, max) : text;

  Future<void> _save() async {
    final l10n = AppLocalizations.of(context);
    final title = _limit(_title.text.trim(), _maxTitle);
    final organization = _limit(_organization.text.trim(), _maxTitle);
    final address = _limit(_address.text.trim(), _maxAddress);
    final isWork = _type == ExperienceType.work;
    String? error;
    if (title.isEmpty || organization.isEmpty) {
      error = l10n.practiceExperienceRequired;
    } else if (_from != null && _to != null && _to!.compareTo(_from!) < 0) {
      error = l10n.practiceExperienceDateRange;
    } else if (needsWorkAddress(_type, _to) && address.isEmpty) {
      error = l10n.practiceExperienceAddressRequired;
    }
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.onSave(
        ExperienceInput(
          type: _type,
          title: title,
          organization: organization,
          address: isWork && address.isNotEmpty ? address : null,
          fromDate: _from,
          toDate: _to,
        ),
      );
      if (mounted) Navigator.pop(context, true);
    } on ApiException catch (caught) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = caught.message ?? l10n.practiceExperienceSaveError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final isWork = _type == ExperienceType.work;
    const gap = SizedBox(height: Space.md);
    Widget dateField({
      required bool from,
      required TextEditingController text,
      required String label,
    }) => AppTextField(
      controller: text,
      fieldKey: Key('experience.${from ? 'from' : 'to'}'),
      label: label,
      readOnly: true,
      onTap: _saving ? null : () => _pick(from: from),
      trailing: text.text.isEmpty
          ? Icon(Icons.calendar_today_outlined, color: p.textSecondary)
          : IconButton(
              key: Key('experience.${from ? 'from' : 'to'}.clear'),
              icon: const Icon(Icons.close_rounded),
              onPressed: _saving
                  ? null
                  : () => setState(() => from ? _setFrom(null) : _setTo(null)),
            ),
    );
    return Padding(
      padding: EdgeInsets.fromLTRB(
        Space.page,
        0,
        Space.page,
        Space.md + MediaQuery.viewInsetsOf(context).bottom,
      ),
      child: SafeArea(
        top: false,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(widget.title, style: theme.textTheme.headlineSmall),
              const SizedBox(height: Space.xs),
              Text(widget.description, style: theme.textTheme.bodyMedium),
              gap,
              Row(
                children: [
                  for (final type in ExperienceType.values) ...[
                    if (type != ExperienceType.values.first)
                      const SizedBox(width: Space.xs),
                    AppChip(
                      key: Key('experience.type.${type.name}'),
                      label: type == ExperienceType.education
                          ? l10n.practiceExperienceEducation
                          : l10n.practiceExperienceWork,
                      icon: type == ExperienceType.education
                          ? Icons.school_outlined
                          : Icons.work_outline_rounded,
                      selected: _type == type,
                      onTap: () => setState(() {
                        _type = type;
                        _error = null;
                      }),
                    ),
                  ],
                ],
              ),
              gap,
              AppTextField(
                controller: _title,
                fieldKey: const Key('experience.title'),
                label: isWork
                    ? l10n.practiceExperiencePosition
                    : l10n.practiceExperienceDegree,
                required: true,
                textCapitalization: TextCapitalization.sentences,
              ),
              gap,
              AppTextField(
                controller: _organization,
                fieldKey: const Key('experience.organization'),
                label: isWork
                    ? l10n.practiceExperienceOrganization
                    : l10n.practiceExperienceSchool,
                required: true,
                textCapitalization: TextCapitalization.sentences,
              ),
              if (isWork) ...[
                gap,
                AppTextField(
                  controller: _address,
                  fieldKey: const Key('experience.address'),
                  label: l10n.practiceExperienceAddress,
                  hint: l10n.practiceExperienceAddressHint,
                  required: needsWorkAddress(_type, _to),
                  textCapitalization: TextCapitalization.sentences,
                ),
                const SizedBox(height: Space.xxs),
                Text(
                  needsWorkAddress(_type, _to)
                      ? l10n.practiceExperienceAddressRequiredHint
                      : l10n.practiceExperienceAddressOptionalHint,
                  style: theme.textTheme.bodySmall,
                ),
              ],
              gap,
              dateField(
                from: true,
                text: _fromText,
                label: l10n.practiceExperienceFrom,
              ),
              gap,
              dateField(
                from: false,
                text: _toText,
                label: l10n.practiceExperienceTo,
              ),
              const SizedBox(height: Space.xxs),
              Text(
                l10n.practiceExperienceToHint,
                style: theme.textTheme.bodySmall,
              ),
              if (_error != null) ...[
                gap,
                FormBanner.error(_error!, key: const Key('experience.error')),
              ],
              gap,
              AppButton(
                key: const Key('experience.save'),
                label: l10n.practiceExperienceSave,
                variant: AppButtonVariant.brand,
                loading: _saving,
                onPressed: _save,
              ),
              const SizedBox(height: Space.xs),
              AppButton(
                label: l10n.cancel,
                variant: AppButtonVariant.ghost,
                onPressed: _saving ? null : () => Navigator.pop(context, false),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
