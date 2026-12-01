import 'package:flutter/material.dart';

import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/banks.dart';
import '../../utils/format.dart';

// The bank's mark from the VietQR directory, or its initials while it
// loads or when offline.
class BankLogo extends StatelessWidget {
  const BankLogo({
    super.key,
    required this.bankCode,
    required this.bankName,
    this.size = 44,
  });

  final String bankCode;
  final String bankName;
  final double size;

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final bank = bankByCode(bankCode);
    final monogram = Center(
      child: Text(
        nameInitials(bank?.shortName ?? bankName),
        style: Theme.of(context).textTheme.labelMedium
            ?.copyWith(color: p.brand),
      ),
    );
    return Container(
      width: size,
      height: size,
      padding: const EdgeInsets.all(Space.xxs),
      decoration: BoxDecoration(
        color: p.surface,
        borderRadius: BorderRadius.circular(Radii.sm),
        border: Border.all(color: p.border),
      ),
      child: bank == null
          ? monogram
          : Image.network(
              bank.logoUrl,
              fit: BoxFit.contain,
              errorBuilder: (_, _, _) => monogram,
              loadingBuilder: (_, child, progress) =>
                  progress == null ? child : monogram,
            ),
    );
  }
}
