import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/validation_messages.dart';
import '../../models/account.dart';
import '../../services/core/api_exception.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../widgets/account/avatar_editor.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/form_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_text_field.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/info_row.dart';
import '../../widgets/ui/state_views.dart';
import '../../widgets/ui/titled_card.dart';

// Account → Personal details, as the web's profile page: avatar (change,
// remove), name, phone, date of birth; email, status and creation date
// read only.
class ProfileScreen extends ConsumerWidget {
  const ProfileScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final profile = ref.watch(userProfileProvider);
    final value = profile.value;
    if (value == null) {
      return DetailScaffold(
        title: l10n.personalInfo,
        body: profile.hasError
            ? ErrorState(
                error: profile.error,
                onRetry: () => ref.invalidate(userProfileProvider),
              )
            : const LoadingView(),
      );
    }
    return _ProfileForm(profile: value);
  }
}

class _ProfileForm extends ConsumerStatefulWidget {
  const _ProfileForm({required this.profile});

  final UserProfile profile;

  @override
  ConsumerState<_ProfileForm> createState() => _ProfileFormState();
}

class _ProfileFormState extends ConsumerState<_ProfileForm> {
  final _formKey = GlobalKey<FormState>();
  late final _name = TextEditingController(text: widget.profile.name);
  late final _phone = TextEditingController(text: widget.profile.phone ?? '');
  late DateTime? _dateOfBirth = DateTime.tryParse(
    widget.profile.dateOfBirth ?? '',
  );
  late final _dateText = TextEditingController(
    text: _dateOfBirth == null
        ? ''
        : DateFormat('dd/MM/yyyy').format(_dateOfBirth!),
  );
  bool _saving = false;
  String? _error;
  String? _saved;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _dateText.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _dateOfBirth ?? DateTime(DateTime.now().year - 25),
      firstDate: DateTime(1900),
      lastDate: DateTime.now(),
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );
    if (picked == null) return;
    setState(() {
      _dateOfBirth = picked;
      _dateText.text = DateFormat('dd/MM/yyyy').format(picked);
    });
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    setState(() {
      _saving = true;
      _error = null;
      _saved = null;
    });
    try {
      final updated = await ref
          .read(accountServiceProvider)
          .updateProfile(
            name: _name.text.trim(),
            // Left empty (an account made through Google has neither yet):
            // not sent, so it stays as it is.
            phone: _phone.text.trim().isEmpty ? null : _phone.text.trim(),
            dateOfBirth: _dateOfBirth == null
                ? null
                : DateFormat('yyyy-MM-dd').format(_dateOfBirth!),
          );
      await ref
          .read(authControllerProvider.notifier)
          .updateUser(
            name: updated.name,
            phone: updated.phone,
            avatarUrl: updated.avatarUrl,
          );
      ref.invalidate(userProfileProvider);
      _saved = l10n.profileSaved;
    } on ApiException catch (error) {
      _error = errorMessage(l10n, error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final profile = widget.profile;
    const gap = SizedBox(height: Space.sm);
    return FormScaffold(
      title: l10n.personalInfo,
      submit: AppButton(
        key: const Key('profile.save'),
        label: l10n.saveChanges,
        loading: _saving,
        onPressed: _save,
      ),
      children: [
        AvatarEditor(profile: profile),
        const SizedBox(height: Space.lg),
        Form(
          key: _formKey,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              AppTextField(
                controller: _name,
                fieldKey: const Key('profile.name'),
                label: l10n.fullName,
                required: true,
                textCapitalization: TextCapitalization.words,
                validator: l10n.nameError,
              ),
              gap,
              AppTextField(
                controller: _phone,
                fieldKey: const Key('profile.phone'),
                label: l10n.phone,
                keyboardType: TextInputType.phone,
                validator: (value) => (value ?? '').trim().isEmpty
                    ? null
                    : l10n.phoneError(value),
              ),
              gap,
              AppTextField(
                key: const Key('profile.dateOfBirth'),
                controller: _dateText,
                label: l10n.dateOfBirth,
                readOnly: true,
                clearable: false,
                onTap: _pickDate,
                validator: (_) => _dateOfBirth == null
                    ? null
                    : l10n.dateOfBirthError(_dateOfBirth),
                trailing: const Padding(
                  padding: EdgeInsets.all(Space.sm),
                  child: Icon(Icons.calendar_today_outlined),
                ),
              ),
            ],
          ),
        ),
        if (_error != null) ...[gap, FormBanner.error(_error!)],
        if (_saved != null) ...[gap, FormBanner.success(_saved!)],
        const SizedBox(height: Space.lg),
        TitledCard(
          title: l10n.accountInfo,
          child: Column(
            children: [
              InfoRow(label: l10n.email, value: profile.email),
              InfoRow(
                label: l10n.accountStatus,
                value: profile.isActive ? l10n.statusActive : l10n.statusLocked,
              ),
              InfoRow(
                label: l10n.accountCreatedAt,
                value: profile.createdAt == null
                    ? null
                    : formatDate(profile.createdAt!),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
