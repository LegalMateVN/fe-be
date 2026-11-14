import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import 'quick_actions_card.dart';

// Every home service in a grid, from "See all" under the curved carousel.
// Tapping one closes the sheet, then runs it.
class AllServicesSheet extends StatelessWidget {
  const AllServicesSheet({super.key, required this.actions});

  final List<QuickAction> actions;

  static const _columns = 3;

  static Future<void> show(BuildContext context, List<QuickAction> actions) =>
      showModalBottomSheet<void>(
        context: context,
        useRootNavigator: true,
        showDragHandle: true,
        backgroundColor: context.palette.surface,
        builder: (_) => AllServicesSheet(actions: actions),
      );

  @override
  Widget build(BuildContext context) {
    final p = context.palette;
    final theme = Theme.of(context);
    return SafeArea(
      key: const Key('home.servicesSheet'),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(Space.page, 0, Space.page, Space.lg),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              AppLocalizations.of(context).homeAllServices,
              style: theme.textTheme.titleLarge,
            ),
            const SizedBox(height: Space.md),
            GridView.count(
              crossAxisCount: _columns,
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              mainAxisSpacing: Space.xs,
              crossAxisSpacing: Space.xs,
              childAspectRatio: 1.05,
              children: [
                for (var i = 0; i < actions.length; i++)
                  InkWell(
                    key: Key('home.servicesSheet.$i'),
                    borderRadius: BorderRadius.circular(Radii.md),
                    onTap: () {
                      Navigator.of(context).pop();
                      actions[i].onTap();
                    },
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Container(
                          width: 56,
                          height: 56,
                          decoration: BoxDecoration(
                            color: p.brandSoft,
                            shape: BoxShape.circle,
                          ),
                          child: Icon(
                            actions[i].icon,
                            color: p.brand,
                            size: 26,
                          ),
                        ),
                        const SizedBox(height: Space.xs),
                        Text(
                          actions[i].label,
                          textAlign: TextAlign.center,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                          style: theme.textTheme.labelMedium,
                        ),
                      ],
                    ),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
