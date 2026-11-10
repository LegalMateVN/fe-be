import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/lawyer_labels.dart';
import '../../models/lawyer_query.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';

// Picks the order of the lawyer search; pops the chosen sort.
class SortSheet extends StatelessWidget {
  const SortSheet({super.key, required this.current});

  final LawyerSort current;

  static Future<LawyerSort?> show(BuildContext context, LawyerSort current) =>
      showModalBottomSheet<LawyerSort>(
        context: context,
        // Over the floating tab bar, not under it.
        useRootNavigator: true,
        builder: (_) => SortSheet(current: current),
      );

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    return SafeArea(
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
              l10n.sortBy,
              style: Theme.of(context).textTheme.headlineSmall,
            ),
          ),
          for (final sort in LawyerSort.values)
            ListTile(
              key: Key('sort.${sort.value}'),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: Space.page,
              ),
              title: Text(l10n.sortLabel(sort)),
              trailing: sort == current
                  ? Icon(Icons.check_circle_rounded, color: p.brand)
                  : null,
              onTap: () => Navigator.pop(context, sort),
            ),
          const SizedBox(height: Space.sm),
        ],
      ),
    );
  }
}
