import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../l10n/guide_texts.dart';
import '../../models/auth_user.dart';
import '../../models/guide.dart';
import '../../router/routes.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/ui/app_card.dart';
import '../../widgets/ui/state_views.dart';

// One topic of the user guide: its numbered steps, each a sentence and a
// screenshot of the app whose red numbered boxes match the sentence; a tap
// opens the screenshot full screen to zoom. Previous / next walk through
// the topics of the same audience.
class GuideTopicScreen extends ConsumerWidget {
  const GuideTopicScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final auth = ref.watch(authControllerProvider);
    final lawyer = auth is SignedIn && auth.user.role == UserRole.lawyer;
    final found = findGuideTopic(slug);
    final topic =
        found != null &&
            guideAudiencesFor(lawyer: lawyer).contains(found.audience)
        ? found
        : null;
    final language = l10n.localeName;
    if (topic == null) {
      return DetailScaffold(
        title: l10n.guideTitle,
        body: EmptyState(
          icon: Icons.help_outline_rounded,
          title: l10n.guideNotFound,
        ),
      );
    }
    final title = guideText(language, '${topic.slug}.title');
    final siblings = guideTopics
        .where((t) => t.audience == topic.audience)
        .toList();
    final index = siblings.indexOf(topic);
    final next = index + 1 < siblings.length ? siblings[index + 1] : null;
    return DetailScaffold(
      title: title,
      body: ListView(
        key: const Key('guide.steps'),
        padding: listPadding(context, top: Space.md),
        children: [
          Text(
            guideText(language, '${topic.slug}.summary'),
            style: theme.textTheme.bodyMedium?.copyWith(color: p.textSecondary),
          ),
          const SizedBox(height: Space.md),
          for (var step = 1; step <= topic.steps; step++) ...[
            AppCard(
              key: Key('guide.step.$step'),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      CircleAvatar(
                        radius: 13,
                        backgroundColor: p.brand,
                        child: Text(
                          '$step',
                          style: theme.textTheme.labelLarge?.copyWith(
                            color: Colors.white,
                          ),
                        ),
                      ),
                      const SizedBox(width: Space.sm),
                      Expanded(
                        child: Text.rich(
                          _bold(
                            guideText(language, '${topic.slug}.s$step'),
                            theme,
                          ),
                          style: theme.textTheme.bodyMedium,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: Space.sm),
                  GestureDetector(
                    onTap: () => _zoom(context, topic.image(step), l10n),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(Radii.md),
                      child: DecoratedBox(
                        position: DecorationPosition.foreground,
                        decoration: BoxDecoration(
                          border: Border.all(color: p.border),
                          borderRadius: BorderRadius.circular(Radii.md),
                        ),
                        child: Image.asset(
                          topic.image(step),
                          fit: BoxFit.fitWidth,
                          semanticLabel: l10n.guideImageLabel(step, title),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: Space.md),
          ],
          if (next != null)
            Align(
              alignment: Alignment.centerRight,
              child: TextButton.icon(
                key: const Key('guide.next'),
                onPressed: () =>
                    context.pushReplacement(Routes.guideTopic(next.slug)),
                icon: const Icon(Icons.arrow_forward_rounded),
                iconAlignment: IconAlignment.end,
                label: Text(
                  '${l10n.guideNext}: ${guideText(language, '${next.slug}.title')}',
                ),
              ),
            ),
          Text(
            l10n.guideStillStuck,
            style: theme.textTheme.bodySmall?.copyWith(color: p.textSecondary),
          ),
        ],
      ),
    );
  }
}

// "Chạm **Đăng ký**" with the bold parts bold.
TextSpan _bold(String text, ThemeData theme) {
  final parts = text.split('**');
  return TextSpan(
    children: [
      for (var i = 0; i < parts.length; i++)
        TextSpan(
          text: parts[i],
          style: i.isOdd ? const TextStyle(fontWeight: FontWeight.w700) : null,
        ),
    ],
  );
}

void _zoom(BuildContext context, String asset, AppLocalizations l10n) {
  showDialog<void>(
    context: context,
    barrierColor: Colors.black87,
    builder: (dialogContext) => Dialog.fullscreen(
      backgroundColor: Colors.black,
      child: Stack(
        children: [
          Positioned.fill(
            child: InteractiveViewer(
              maxScale: 4,
              child: Center(child: Image.asset(asset)),
            ),
          ),
          SafeArea(
            child: Align(
              alignment: Alignment.topRight,
              child: IconButton(
                key: const Key('guide.zoomClose'),
                tooltip: l10n.guideCloseImage,
                color: Colors.white,
                icon: const Icon(Icons.close_rounded),
                onPressed: () => Navigator.of(dialogContext).pop(),
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
