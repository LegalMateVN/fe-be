import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/withdrawal.dart';
import '../../services/core/api_exception.dart';
import '../../state/wallet_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/banks.dart';
import '../ui/app_button.dart';
import '../ui/app_text_field.dart';
import '../ui/form_banner.dart';
import '../ui/state_views.dart';
import 'bank_picker_sheet.dart';

// Add a bank account, or edit `account`: bank, number, holder (in capitals
// as banks print it). The saved account, or null when dismissed.
class BankAccountSheet extends ConsumerStatefulWidget {
  const BankAccountSheet({super.key, this.account});

  final BankAccount? account;

  static Future<BankAccount?> show(
    BuildContext context, {
    BankAccount? account,
  }) => showModalBottomSheet<BankAccount>(
    context: context,
    useRootNavigator: true,
    isScrollControlled: true,
    builder: (_) => BankAccountSheet(account: account),
  );

  @override
  ConsumerState<BankAccountSheet> createState() => _BankAccountSheetState();
}

class _BankAccountSheetState extends ConsumerState<BankAccountSheet> {
  final _formKey = GlobalKey<FormState>();
  late final _bank = TextEditingController();
  late final _number = TextEditingController(
    text: widget.account?.accountNumber,
  );
  late final _holder = TextEditingController(
    text: widget.account?.accountHolderName,
  );
  Bank? _chosen;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _chosen = bankByCode(widget.account?.bankCode ?? '');
    _bank.text = _chosen?.shortName ?? '';
  }

  @override
  void dispose() {
    _bank.dispose();
    _number.dispose();
    _holder.dispose();
    super.dispose();
  }

  Future<void> _pickBank() async {
    final bank = await BankPickerSheet.show(context, selected: _chosen?.code);
    if (bank == null) return;
    setState(() => _chosen = bank);
    _bank.text = bank.shortName;
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    final l10n = AppLocalizations.of(context);
    final bank = _chosen!;
    final number = _number.text.trim();
    final holder = _holder.text.trim().toUpperCase();
    setState(() {
      _saving = true;
      _error = null;
    });
    final service = ref.read(withdrawalServiceProvider);
    try {
      final account = widget.account;
      final saved = account == null
          ? await service.createBankAccount(
              bankCode: bank.code,
              bankName: bank.name,
              accountNumber: number,
              accountHolderName: holder,
            )
          : await service.updateBankAccount(
              account.id,
              bankCode: bank.code,
              bankName: bank.name,
              accountNumber: number,
              accountHolderName: holder,
            );
      ref.invalidate(bankAccountsProvider);
      if (mounted) Navigator.pop(context, saved);
    } on ApiException catch (error) {
      setState(() {
        _saving = false;
        _error = errorMessage(
          l10n,
          error,
          fallback: l10n.withdrawBankSaveError,
        );
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    const gap = SizedBox(height: Space.sm);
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
          child: Form(
            key: _formKey,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  widget.account == null
                      ? l10n.withdrawBankAddTitle
                      : l10n.withdrawBankEditTitle,
                  style: theme.textTheme.headlineSmall,
                ),
                const SizedBox(height: Space.xxs),
                Text(
                  l10n.withdrawBankNameHint,
                  style: theme.textTheme.bodySmall,
                ),
                const SizedBox(height: Space.md),
                AppTextField(
                  controller: _bank,
                  fieldKey: const Key('bankForm.bank'),
                  label: l10n.withdrawBankLabel,
                  hint: l10n.withdrawBankPlaceholder,
                  required: true,
                  readOnly: true,
                  onTap: _pickBank,
                  trailing: const Padding(
                    padding: EdgeInsets.only(right: Space.xs),
                    child: Icon(Icons.expand_more_rounded),
                  ),
                  validator: (_) =>
                      _chosen == null ? l10n.withdrawBankRequired : null,
                ),
                gap,
                AppTextField(
                  controller: _number,
                  fieldKey: const Key('bankForm.number'),
                  label: l10n.withdrawBankNumberLabel,
                  required: true,
                  keyboardType: TextInputType.number,
                  validator: (v) => isValidAccountNumber((v ?? '').trim())
                      ? null
                      : l10n.withdrawBankNumberInvalid,
                ),
                gap,
                AppTextField(
                  controller: _holder,
                  fieldKey: const Key('bankForm.holder'),
                  label: l10n.withdrawBankHolderLabel,
                  required: true,
                  textCapitalization: TextCapitalization.characters,
                  textInputAction: TextInputAction.done,
                  onSubmitted: (_) => _save(),
                  validator: (v) => (v ?? '').trim().isEmpty
                      ? l10n.withdrawBankHolderRequired
                      : null,
                ),
                if (_error != null) ...[gap, FormBanner.error(_error!)],
                const SizedBox(height: Space.md),
                AppButton(
                  key: const Key('bankForm.save'),
                  label: l10n.withdrawBankSave,
                  loading: _saving,
                  onPressed: _save,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
