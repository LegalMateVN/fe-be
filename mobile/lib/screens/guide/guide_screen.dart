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
import '../../widgets/ui/menu_tile.dart';

// Account → Hướng dẫn sử dụng, next to the terms (the web's /guide): an
// item of its own rather than slides on first launch. A lawyer sees the
// lawyer topics, a client (or a guest) all of them.
class GuideScreen extends ConsumerWidget {
  const GuideScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final auth = ref.watch(authControllerProvider);
    final lawyer = auth is SignedIn && auth.user.role == UserRole.lawyer;
    final language = l10n.localeName;
    return DetailScaffold(
      title: l10n.guideTitle,
      body: ListView(
        key: const Key('guide.list'),
        padding: listPadding(context, top: Space.md),
        children: [
          Text(
            l10n.guideSubtitle,
            style: theme.textTheme.bodySmall?.copyWith(color: p.textSecondary),
          ),
          for (final audience in guideAudiencesFor(lawyer: lawyer)) ...[
            const SizedBox(height: Space.lg),
            Text(
              audience == GuideAudience.client
                  ? l10n.guideForClients
                  : l10n.guideForLawyers,
              style: theme.textTheme.titleMedium,
            ),
            const SizedBox(height: Space.sm),
            for (final topic in guideTopics.where(
              (t) => t.audience == audience,
            )) ...[
              MenuTile(
                key: Key('guide.${topic.slug}'),
                icon: topic.icon,
                title: guideText(language, '${topic.slug}.title'),
                subtitle: guideText(language, '${topic.slug}.summary'),
                onTap: () => context.push(Routes.guideTopic(topic.slug)),
              ),
              const SizedBox(height: Space.sm),
            ],
          ],
        ],
      ),
    );
  }
}
