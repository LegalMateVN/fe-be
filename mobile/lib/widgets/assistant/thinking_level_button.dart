import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/chat.dart';
import '../../state/thinking_level_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/status_pill.dart';

// The composer's thinking level: a pill showing the chosen level, opening
// a sheet with every level (the web's picker). Hidden when there is none.
class ThinkingLevelButton extends ConsumerWidget {
  const ThinkingLevelButton({super.key});

  // Fast for the shortest level, deep for the longest, in between for the
  // rest, as iconForThinkingLevel on the web.
  static IconData iconFor(ThinkingLevel level, List<ThinkingLevel> sorted) {
    final index = sorted.indexWhere((o) => o.id == level.id);
    if (index <= 0) return Icons.bolt_rounded;
    if (index == sorted.length - 1) return Icons.psychology_rounded;
    return Icons.speed_rounded;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final state = ref.watch(thinkingLevelProvider);
    final selected = state.selected;
    if (selected == null) return const SizedBox.shrink();
    return Material(
      color: p.surfaceMuted,
      shape: const StadiumBorder(),
      child: InkWell(
        key: const Key('assistant.thinkingLevel'),
        customBorder: const StadiumBorder(),
        onTap: () => showModalBottomSheet<void>(
          context: context,
          useRootNavigator: true,
          builder: (_) => const _ThinkingLevelSheet(),
        ),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(iconFor(selected, state.options), size: 16, color: p.brand),
              const SizedBox(width: 4),
              Text(
                selected.label(l10n.localeName),
                style: Theme.of(context).textTheme.labelMedium,
              ),
              Icon(Icons.expand_more_rounded, size: 16, color: p.textSecondary),
            ],
          ),
        ),
      ),
    );
  }
}

class _ThinkingLevelSheet extends ConsumerWidget {
  const _ThinkingLevelSheet();

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final state = ref.watch(thinkingLevelProvider);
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
              l10n.thinkingLevel,
              style: Theme.of(context).textTheme.headlineSmall,
            ),
          ),
          for (final option in state.options)
            ListTile(
              key: Key('thinkingLevel.${option.id}'),
              contentPadding: const EdgeInsets.symmetric(
                horizontal: Space.page,
              ),
              leading: Icon(
                ThinkingLevelButton.iconFor(option, state.options),
                color: p.brand,
              ),
              title: Text(option.label(l10n.localeName)),
              subtitle: option.isMostUsed
                  ? Align(
                      alignment: Alignment.centerLeft,
                      child: StatusPill(
                        label: l10n.thinkingLevelMostUsed,
                        tone: StatusTone.success,
                      ),
                    )
                  : null,
              trailing: option.id == state.selectedId
                  ? Icon(Icons.check_circle_rounded, color: p.brand)
                  : null,
              onTap: () {
                ref.read(thinkingLevelProvider.notifier).select(option.id);
                Navigator.pop(context);
              },
            ),
          const SizedBox(height: Space.sm),
        ],
      ),
    );
  }
}
