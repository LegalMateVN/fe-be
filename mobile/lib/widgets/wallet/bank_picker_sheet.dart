import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/banks.dart';
import 'bank_logo.dart';

// The list of banks to pay out to, the chosen one ticked.
class BankPickerSheet extends StatelessWidget {
  const BankPickerSheet({super.key, this.selected});

  final String? selected;

  static Future<Bank?> show(BuildContext context, {String? selected}) =>
      showModalBottomSheet<Bank>(
        context: context,
        useRootNavigator: true,
        isScrollControlled: true,
        builder: (_) => BankPickerSheet(selected: selected),
      );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.sizeOf(context).height * 0.75,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(
                Space.page,
                0,
                Space.page,
                Space.xs,
              ),
              child: Text(
                l10n.withdrawBankPlaceholder,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
            ),
            Flexible(
              child: ListView(
                shrinkWrap: true,
                children: [
                  for (final bank in banks)
                    ListTile(
                      key: Key('bank.${bank.code}'),
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: Space.page,
                      ),
                      leading: BankLogo(
                        bankCode: bank.code,
                        bankName: bank.name,
                        size: 40,
                      ),
                      title: Text(bank.shortName),
                      subtitle: Text(
                        bank.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      trailing: bank.code == selected
                          ? Icon(Icons.check_rounded, color: p.brand)
                          : null,
                      onTap: () => Navigator.pop(context, bank),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
