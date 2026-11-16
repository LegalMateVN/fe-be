import 'package:flutter/material.dart';

import '../../models/topup.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// A payment gateway's mark: its wordmark in white on its brand colour, drawn
// rather than fetched like the web's ProviderLogo (payment-logo.tsx):
// neither gateway has a logo directory to load from the way banks do.
class ProviderLogo extends StatelessWidget {
  const ProviderLogo({super.key, required this.provider, this.size = 32});

  final PaymentProvider provider;
  // The tile's height; it is half as wide again.
  final double size;

  @override
  Widget build(BuildContext context) {
    final (label, color) = switch (provider) {
      PaymentProvider.payos => ('payOS', ProviderColors.payos),
      PaymentProvider.momo => ('MoMo', ProviderColors.momo),
    };
    return Container(
      key: Key('providerLogo.${provider.value}'),
      width: size * 1.5,
      height: size,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: color,
        borderRadius: BorderRadius.circular(size >= 40 ? Radii.sm : Radii.xs),
      ),
      child: FittedBox(
        fit: BoxFit.scaleDown,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: Space.xxs),
          child: Text(
            label,
            maxLines: 1,
            style: Theme.of(context).textTheme.labelLarge?.copyWith(
              color: ProviderColors.onProvider,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.3,
              fontSize: size * 0.38,
            ),
          ),
        ),
      ),
    );
  }
}
