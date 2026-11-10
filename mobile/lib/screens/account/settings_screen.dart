import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../state/preferences_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/app_segmented.dart';
import '../../widgets/ui/titled_card.dart';

// Account → Settings: the web's language and light/dark switches, kept on
// this device.
class SettingsScreen extends ConsumerWidget {
  const SettingsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final settings = ref.watch(settingsProvider);
    final controller = ref.read(settingsProvider.notifier);
    return DetailScaffold(
      title: l10n.settings,
      body: ListView(
        padding: const EdgeInsets.all(Space.page),
        children: [
          TitledCard(
            title: l10n.language,
            child: AppSegmented<String>(
              value: settings.languageCode ?? 'system',
              onChanged: (code) =>
                  controller.setLanguage(code == 'system' ? null : code),
              options: [
                SegmentOption('system', l10n.followPhone),
                const SegmentOption('vi', 'Tiếng Việt'),
                const SegmentOption('en', 'English'),
              ],
            ),
          ),
          const SizedBox(height: Space.md),
          TitledCard(
            title: l10n.appearance,
            child: AppSegmented<ThemeMode>(
              value: settings.themeMode,
              onChanged: controller.setThemeMode,
              options: [
                SegmentOption(ThemeMode.system, l10n.followPhone),
                SegmentOption(
                  ThemeMode.light,
                  l10n.themeLight,
                  icon: Icons.light_mode_outlined,
                ),
                SegmentOption(
                  ThemeMode.dark,
                  l10n.themeDark,
                  icon: Icons.dark_mode_outlined,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
