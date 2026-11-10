import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth.dart';
import '../../models/auth_user.dart';
import '../../router/app_router.dart';
import '../../services/api_exception.dart';
import '../../state/auth_state.dart';
import '../../widgets/auth_scaffold.dart';
import '../../widgets/form_message.dart';
import '../../widgets/password_field.dart';
import '../../widgets/resend_verification_button.dart';
import '../../widgets/validation_messages.dart';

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
  String? _error;
  String? _registeredEmail;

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
      return _VerificationSent(email: registeredEmail);
    }
    return AuthScaffold(
      title: l10n.registerTitle,
      subtitle: l10n.registerSubtitle,
      showBack: true,
      child: Form(
        key: _formKey,
        child: AutofillGroup(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SegmentedButton<UserRole>(
                segments: [
                  ButtonSegment(
                    value: UserRole.user,
                    label: Text(l10n.registerAsClient),
                    icon: const Icon(Icons.person_outline),
                  ),
                  ButtonSegment(
                    value: UserRole.lawyer,
                    label: Text(l10n.registerAsLawyer),
                    icon: const Icon(Icons.gavel_outlined),
                  ),
                ],
                selected: {_role},
                onSelectionChanged: (selection) =>
                    setState(() => _role = selection.first),
              ),
              if (_role == UserRole.lawyer) ...[
                const SizedBox(height: 12),
                Text(
                  l10n.lawyerRegisterHint,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
              const SizedBox(height: 20),
              TextFormField(
                key: const Key('register.name'),
                controller: _name,
                textInputAction: TextInputAction.next,
                textCapitalization: TextCapitalization.words,
                autofillHints: const [AutofillHints.name],
                decoration: InputDecoration(
                  labelText: l10n.fullName,
                  hintText: l10n.namePlaceholder,
                ),
                validator: l10n.nameError,
              ),
              const SizedBox(height: 16),
              TextFormField(
                key: const Key('register.email'),
                controller: _email,
                keyboardType: TextInputType.emailAddress,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.email],
                decoration: InputDecoration(
                  labelText: l10n.email,
                  hintText: 'email@example.com',
                ),
                validator: l10n.emailError,
              ),
              const SizedBox(height: 16),
              TextFormField(
                key: const Key('register.phone'),
                controller: _phone,
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                autofillHints: const [AutofillHints.telephoneNumber],
                decoration: InputDecoration(
                  labelText: l10n.phone,
                  hintText: '0912345678',
                ),
                validator: l10n.phoneError,
              ),
              const SizedBox(height: 16),
              TextFormField(
                key: const Key('register.dateOfBirth'),
                controller: _dateOfBirthText,
                readOnly: true,
                onTap: _pickDateOfBirth,
                decoration: InputDecoration(
                  labelText: l10n.dateOfBirth,
                  hintText: 'dd/mm/yyyy',
                  suffixIcon: const Icon(Icons.calendar_today_outlined),
                ),
                validator: (_) => l10n.dateOfBirthError(_dateOfBirth),
              ),
              const SizedBox(height: 16),
              PasswordField(
                key: const Key('register.password'),
                controller: _password,
                label: l10n.password,
                hint: l10n.minPasswordPlaceholder,
                autofillHints: const [AutofillHints.newPassword],
                validator: l10n.passwordError,
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(4, 6, 4, 0),
                child: Text(
                  l10n.passwordHint,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ),
              const SizedBox(height: 16),
              PasswordField(
                key: const Key('register.confirmPassword'),
                controller: _confirmPassword,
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
              const SizedBox(height: 20),
              if (_error != null) ...[
                FormMessage.error(_error!),
                const SizedBox(height: 16),
              ],
              FilledButton(
                key: const Key('register.submit'),
                onPressed: _submitting ? null : _submit,
                child: Text(_submitting ? l10n.registering : l10n.register),
              ),
              const SizedBox(height: 20),
              Wrap(
                alignment: WrapAlignment.center,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  Text(l10n.hasAccount),
                  TextButton(
                    onPressed: () => context.go(Routes.login),
                    child: Text(l10n.signIn),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _VerificationSent extends StatelessWidget {
  const _VerificationSent({required this.email});

  final String email;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    return AuthScaffold(
      title: l10n.verifySentTitle,
      subtitle: l10n.verifySentBody(email),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Icon(
            Icons.mark_email_unread_outlined,
            size: 56,
            color: theme.colorScheme.primary,
          ),
          const SizedBox(height: 16),
          Text(
            l10n.verifySentHint,
            textAlign: TextAlign.center,
            style: theme.textTheme.bodySmall,
          ),
          const SizedBox(height: 20),
          ResendVerificationButton(email: email, startCoolingDown: true),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: () => context.go(Routes.login),
            child: Text(l10n.backToLogin),
          ),
        ],
      ),
    );
  }
}
