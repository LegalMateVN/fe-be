import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/form_scaffold.dart';
import '../../widgets/ui/app_button.dart';
import '../../widgets/ui/app_chip.dart';
import '../../widgets/ui/app_text_field.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/form_banner.dart';
import '../../widgets/ui/password_field.dart';
import '../../widgets/ui/state_views.dart';

// Account → Delete account, as the web's delete section: what happens
// (locked now, erased after the grace period), the reason (a note for
// "other"), the password — or, for an account made through Google that has
// none, a code mailed to it — then a last confirmation. Signs out after.
class DeleteAccountScreen extends ConsumerStatefulWidget {
  const DeleteAccountScreen({super.key});

  @override
  ConsumerState<DeleteAccountScreen> createState() =>
      _DeleteAccountScreenState();
}

class _DeleteAccountScreenState extends ConsumerState<DeleteAccountScreen> {
  final _password = TextEditingController();
  final _code = TextEditingController();
  final _note = TextEditingController();
  DeletionReason? _reason;
  bool _deleting = false;
  bool _sendingCode = false;
  // The masked address the code went to, once sent.
  String? _codeSentTo;
  String? _error;

  bool get _hasPassword =>
      (ref.read(signInMethodsProvider).value ?? SignInMethods.passwordOnly)
          .password;

  @override
  void dispose() {
    _password.dispose();
    _code.dispose();
    _note.dispose();
    super.dispose();
  }

  Future<void> _sendCode() async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _sendingCode = true;
      _error = null;
    });
    try {
      final sentTo = await ref
          .read(accountServiceProvider)
          .requestDeletionCode();
      _codeSentTo = sentTo;
    } on ApiException catch (error) {
      _error = _blockerText(l10n, error) ?? errorMessage(l10n, error);
    } finally {
      if (mounted) setState(() => _sendingCode = false);
    }
  }

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context);
    final error = _reason == null
        ? l10n.deleteReasonRequired
        : _reason == DeletionReason.other && _note.text.trim().isEmpty
        ? l10n.deleteNoteRequired
        : _hasPassword && _password.text.isEmpty
        ? l10n.validationPasswordRequired
        : !_hasPassword && !RegExp(r'^\d{6}$').hasMatch(_code.text.trim())
        ? l10n.deleteCodeRequired
        : null;
    if (error != null) {
      setState(() => _error = error);
      return;
    }
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.deleteAccountConfirmTitle,
      message: l10n.deleteAccountConfirmBody,
      confirmLabel: l10n.deleteAccount,
      cancelLabel: l10n.cancel,
      destructive: true,
    );
    if (!confirmed || !mounted) return;
    setState(() {
      _deleting = true;
      _error = null;
    });
    try {
      await ref
          .read(accountServiceProvider)
          .deleteAccount(
            password: _hasPassword ? _password.text : null,
            code: _hasPassword ? null : _code.text.trim(),
            reason: _reason!,
            note: _reason == DeletionReason.other ? _note.text.trim() : null,
          );
      // The account is gone; end this device's session too.
      await ref.read(authControllerProvider.notifier).logout();
      if (mounted) context.go(Routes.login);
    } on ApiException catch (error) {
      if (mounted) {
        setState(() {
          _deleting = false;
          _error = _blockerText(l10n, error) ?? errorMessage(l10n, error);
        });
      }
    }
  }

  // The backend lists why it refuses in `data` (phase2-data-model.md §7).
  String? _blockerText(AppLocalizations l10n, ApiException error) {
    final data = error.data;
    if (data is! List) return null;
    final lines = [
      for (final blocker in data)
        switch (blocker) {
          'walletBalance' => l10n.blockerWalletBalance,
          'pendingWithdrawal' => l10n.blockerPendingWithdrawal,
          'activeConsultation' => l10n.blockerActiveConsultation,
          _ => null,
        },
    ].nonNulls;
    if (lines.isEmpty) return null;
    return [
      error.message ?? l10n.deleteAccountError,
      ...lines.map((l) => '• $l'),
    ].join('\n');
  }

  String _reasonLabel(AppLocalizations l10n, DeletionReason reason) =>
      switch (reason) {
        DeletionReason.noLongerNeeded => l10n.reasonNoLongerNeeded,
        DeletionReason.foundAlternative => l10n.reasonFoundAlternative,
        DeletionReason.poorExperience => l10n.reasonPoorExperience,
        DeletionReason.privacyConcern => l10n.reasonPrivacyConcern,
        DeletionReason.other => l10n.reasonOther,
      };

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final days = ref.watch(deletionGraceDaysProvider).value ?? 14;
    final hasPassword =
        (ref.watch(signInMethodsProvider).value ?? SignInMethods.passwordOnly)
            .password;
    const gap = SizedBox(height: Space.md);
    return FormScaffold(
      title: l10n.deleteAccount,
      heading: l10n.deleteAccountHeading,
      submit: AppButton(
        key: const Key('delete.submit'),
        label: l10n.deleteAccount,
        variant: AppButtonVariant.brand,
        loading: _deleting,
        onPressed: _submit,
      ),
      children: [
        FormBanner.error(l10n.deleteAccountWarning(days)),
        gap,
        Text(
          l10n.deleteReasonLabel,
          style: Theme.of(context).textTheme.titleSmall,
        ),
        const SizedBox(height: Space.xs),
        Wrap(
          spacing: Space.xs,
          runSpacing: Space.xs,
          children: [
            for (final reason in DeletionReason.values)
              AppChip(
                key: Key('delete.reason.${reason.value}'),
                label: _reasonLabel(l10n, reason),
                selected: _reason == reason,
                onTap: () => setState(() {
                  _reason = reason;
                  _error = null;
                }),
              ),
          ],
        ),
        if (_reason == DeletionReason.other) ...[
          const SizedBox(height: Space.sm),
          AppTextField(
            controller: _note,
            fieldKey: const Key('delete.note'),
            label: l10n.deleteNoteLabel,
            hint: l10n.deleteNotePlaceholder,
            required: true,
            maxLines: 3,
          ),
        ],
        gap,
        if (hasPassword)
          PasswordField(
            controller: _password,
            fieldKey: const Key('delete.password'),
            label: l10n.password,
            hint: l10n.deletePasswordHint,
            textInputAction: TextInputAction.done,
          )
        else ...[
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: AppTextField(
                  controller: _code,
                  fieldKey: const Key('delete.code'),
                  label: l10n.deleteCodeLabel,
                  hint: '123456',
                  keyboardType: TextInputType.number,
                  autofillHints: const [AutofillHints.oneTimeCode],
                  textInputAction: TextInputAction.done,
                ),
              ),
              const SizedBox(width: Space.sm),
              AppButton(
                key: const Key('delete.sendCode'),
                label: _codeSentTo == null
                    ? l10n.deleteSendCode
                    : l10n.deleteResendCode,
                variant: AppButtonVariant.outline,
                expand: false,
                loading: _sendingCode,
                onPressed: _deleting ? null : _sendCode,
              ),
            ],
          ),
          const SizedBox(height: Space.xs),
          Text(
            _codeSentTo == null
                ? l10n.deleteCodeHint
                : l10n.deleteCodeSent(_codeSentTo!),
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ],
        if (_error != null) ...[gap, FormBanner.error(_error!)],
      ],
    );
  }
}
