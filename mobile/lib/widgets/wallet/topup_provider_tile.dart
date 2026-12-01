import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/wallet_labels.dart';
import '../../models/topup.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_card.dart';
import '../ui/status_pill.dart';
import 'provider_logo.dart';

// One gateway to pick: its mark, name, a "test" pill for a sandbox, and
// how it pays (or that it isn't set up). Red outline when chosen.
class TopupProviderTile extends StatelessWidget {
  const TopupProviderTile({
    super.key,
    required this.option,
    required this.selected,
    required this.onTap,
  });

  final TopupProviderOption option;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    return Opacity(
      opacity: option.enabled ? 1 : 0.5,
      child: Container(
        decoration: BoxDecoration(
          borderRadius: Radii.card,
          border: Border.all(
            color: selected ? p.brand : Colors.transparent,
            width: 1.5,
          ),
        ),
        child: AppCard(
          key: Key('topup.provider.${option.provider.value}'),
          onTap: option.enabled ? onTap : null,
          color: selected ? p.brandSoft : null,
          child: Row(
            children: [
              ProviderLogo(provider: option.provider, size: 40),
              const SizedBox(width: Space.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Wrap(
                      spacing: Space.xs,
                      crossAxisAlignment: WrapCrossAlignment.center,
                      children: [
                        Text(
                          l10n.providerLabel(option.provider),
                          style: theme.textTheme.titleSmall,
                        ),
                        if (option.sandbox)
                          StatusPill(
                            label: l10n.topupSandboxBadge,
                            tone: StatusTone.warning,
                          ),
                      ],
                    ),
                    Text(
                      option.enabled
                          ? l10n.providerHint(option.provider)
                          : l10n.topupProviderOff,
                      style: theme.textTheme.bodySmall,
                    ),
                  ],
                ),
              ),
              Icon(
                selected
                    ? Icons.radio_button_checked_rounded
                    : Icons.radio_button_off_rounded,
                color: selected ? p.brand : p.textSecondary,
              ),
            ],
          ),
        ),
      ),
    );
  }
}
