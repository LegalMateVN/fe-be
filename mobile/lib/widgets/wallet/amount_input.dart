import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../ui/app_chip.dart';
import '../ui/app_text_field.dart';

// An amount in VND: digits only, shortcut chips under it, and the limits
// line. Shared by the top-up and withdrawal forms.
class AmountInput extends StatelessWidget {
  const AmountInput({
    super.key,
    required this.controller,
    required this.label,
    required this.quickAmounts,
    this.hint,
    this.validator,
    this.enabled = true,
    this.fieldKey,
  });

  final TextEditingController controller;
  final String label;
  final List<int> quickAmounts;
  // The limits, under the chips.
  final String? hint;
  final FormFieldValidator<String>? validator;
  final bool enabled;
  final Key? fieldKey;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        final current = parseAmount(controller.text);
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AppTextField(
              controller: controller,
              fieldKey: fieldKey,
              label: label,
              required: true,
              readOnly: !enabled,
              keyboardType: TextInputType.number,
              textInputAction: TextInputAction.done,
              validator: validator,
            ),
            const SizedBox(height: Space.sm),
            Wrap(
              spacing: Space.xs,
              runSpacing: Space.xs,
              children: [
                for (final amount in quickAmounts)
                  AppChip(
                    key: Key('amount.$amount'),
                    label: formatVnd(amount, l10n.localeName),
                    selected: current == amount,
                    onTap: enabled ? () => controller.text = '$amount' : () {},
                  ),
              ],
            ),
            if (hint != null) ...[
              const SizedBox(height: Space.xs),
              Text(hint!, style: Theme.of(context).textTheme.bodySmall),
            ],
          ],
        );
      },
    );
  }
}

// The typed amount, ignoring anything but digits ("200.000" → 200000).
int? parseAmount(String text) =>
    int.tryParse(text.replaceAll(RegExp(r'[^0-9]'), ''));
