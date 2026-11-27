import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/validation_messages.dart';
import '../../models/auth.dart';
import '../../models/auth_user.dart';
import '../../services/core/api_exception.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/auth/google_sign_in_section.dart';
import '../../widgets/auth/verification_sent_view.dart';
import '../../widgets/layout/form_scaffold.dart';
import '../../widgets/legal/terms_agreement_field.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_segmented.dart';
import '../../widgets/ui/app_text_field.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/password_field.dart';
import '../../widgets/ui/password_rules.dart';

// Client or lawyer account (the web has /register and /lawyer/register).
// The account works once the email link is opened, so success shows "check
// your email" instead of signing in.
class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});

  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _phone = TextEditingController();
  final _dateOfBirthText = TextEditingController();
  final _password = TextEditingController();
  final _confirmPassword = TextEditingController();
  UserRole _role = UserRole.user;
  DateTime? _dateOfBirth;
  bool _submitting = false;
  bool _acceptTerms = false;
  String? _error;
  String? _registeredEmail;

  @override
  void initState() {
    super.initState();
    _password.addListener(() => setState(() {}));
  }

  @override
  void dispose() {
    for (final controller in [
      _name,
      _email,
      _phone,
      _dateOfBirthText,
      _password,
      _confirmPassword,
    ]) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _pickDateOfBirth() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _dateOfBirth ?? DateTime(now.year - 25),
      firstDate: DateTime(1900),
      lastDate: now,
      initialEntryMode: DatePickerEntryMode.calendarOnly,
    );
    if (picked == null || !mounted) return;
    setState(() {
      _dateOfBirth = picked;
      _dateOfBirthText.text = DateFormat('dd/MM/yyyy').format(picked);
    });
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    setState(() {
      _submitting = true;
      _error = null;
    });
    final payload = RegisterPayload(
      name: _name.text.trim(),
      email: _email.text.trim(),
      phone: _phone.text.trim(),
      password: _password.text,
      dateOfBirth: DateFormat('yyyy-MM-dd').format(_dateOfBirth!),
      acceptTerms: _acceptTerms,
    );
    final authService = ref.read(authServiceProvider);
    try {
      await (_role == UserRole.lawyer
          ? authService.registerLawyer(payload)
          : authService.register(payload));
      _registeredEmail = payload.email;
    } on ApiException catch (error) {
      _error = error.isNetworkError
          ? l10n.connectionError
          : error.message ?? l10n.registerError;
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final registeredEmail = _registeredEmail;
    if (registeredEmail != null) {
      return VerificationSentView(email: registeredEmail);
    }
    const gap = SizedBox(height: Space.sm);
    return FormScaffold(
      title: l10n.register,
      heading: l10n.registerTitle,
      subheading: l10n.registerSubtitle,
      submit: AppButton(
        key: const Key('register.submit'),
        label: l10n.register,
        loading: _submitting,
        onPressed: _submit,
      ),
      children: [
        Form(
          key: _formKey,
          child: AutofillGroup(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                AppSegmented<UserRole>(
                  value: _role,
                  onChanged: (role) => setState(() => _role = role),
                  options: [
                    SegmentOption(
                      UserRole.user,
                      l10n.registerAsClient,
                      icon: Icons.person_outline_rounded,
                    ),
                    SegmentOption(
                      UserRole.lawyer,
                      l10n.registerAsLawyer,
                      icon: Icons.gavel_rounded,
                    ),
                  ],
                ),
                if (_role == UserRole.lawyer) ...[
                  gap,
                  FormBanner.success(l10n.lawyerRegisterHint),
                ],
                // Google is for client accounts only.
                if (_role == UserRole.user) ...[
                  const SizedBox(height: Space.lg),
                  const GoogleSignInSection(orBelow: true),
                ],
                const SizedBox(height: Space.lg),
                AppTextField(
                  controller: _name,
                  fieldKey: const Key('register.name'),
                  label: l10n.fullName,
                  hint: l10n.namePlaceholder,
                  required: true,
                  textCapitalization: TextCapitalization.words,
                  autofillHints: const [AutofillHints.name],
                  validator: l10n.nameError,
                ),
                gap,
                AppTextField(
                  controller: _email,
                  fieldKey: const Key('register.email'),
                  label: l10n.email,
                  hint: 'email@example.com',
                  required: true,
                  keyboardType: TextInputType.emailAddress,
                  autofillHints: const [AutofillHints.email],
                  validator: l10n.emailError,
                ),
                gap,
                AppTextField(
                  controller: _phone,
                  fieldKey: const Key('register.phone'),
                  label: l10n.phone,
                  hint: '0912345678',
                  required: true,
                  keyboardType: TextInputType.phone,
                  autofillHints: const [AutofillHints.telephoneNumber],
                  validator: l10n.phoneError,
                ),
                gap,
                AppTextField(
                  key: const Key('register.dateOfBirth'),
                  controller: _dateOfBirthText,
                  label: l10n.dateOfBirth,
                  hint: 'dd/mm/yyyy',
                  required: true,
                  readOnly: true,
                  clearable: false,
                  onTap: _pickDateOfBirth,
                  validator: (_) => l10n.dateOfBirthError(_dateOfBirth),
                  trailing: const Padding(
                    padding: EdgeInsets.all(Space.sm),
                    child: Icon(Icons.calendar_today_outlined),
                  ),
                ),
                gap,
                PasswordField(
                  controller: _password,
                  fieldKey: const Key('register.password'),
                  label: l10n.password,
                  hint: l10n.minPasswordPlaceholder,
                  autofillHints: const [AutofillHints.newPassword],
                  validator: l10n.passwordError,
                ),
                const SizedBox(height: Space.xs),
                PasswordRules(password: _password.text),
                gap,
                PasswordField(
                  controller: _confirmPassword,
                  fieldKey: const Key('register.confirmPassword'),
                  label: l10n.confirmPassword,
                  hint: l10n.confirmPasswordPlaceholder,
                  autofillHints: const [AutofillHints.newPassword],
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _submit(),
                  validator: (value) {
                    if ((value ?? '').isEmpty) {
                      return l10n.validationConfirmPasswordRequired;
                    }
                    return value != _password.text
                        ? l10n.validationPasswordMismatch
                        : null;
                  },
                ),
                const SizedBox(height: Space.md),
                TermsAgreementField(
                  value: _acceptTerms,
                  forLawyer: _role == UserRole.lawyer,
                  enabled: !_submitting,
                  onChanged: (value) => setState(() => _acceptTerms = value),
                ),
                if (_error != null) ...[
                  const SizedBox(height: Space.md),
                  FormBanner.error(_error!),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }
}
