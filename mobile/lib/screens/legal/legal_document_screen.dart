import 'package:flutter/material.dart';
import 'package:flutter_markdown_plus/flutter_markdown_plus.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/legal.dart';
import '../../router/routes.dart';
import '../../state/legal_state.dart';
import '../../theme/tokens/colors.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/legal/legal_labels.dart';
import '../../widgets/ui/state_views.dart';

// One legal document (the web's /legal/[slug]), opened from the sign-up
// form, the Account tab, or a link in another document. Readable signed
// out and by a lawyer (redirect.dart).
class LegalDocumentScreen extends ConsumerWidget {
  const LegalDocumentScreen({super.key, required this.slug});

  final String slug;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final known = LegalSlug.parse(slug);
    if (known == null) {
      return DetailScaffold(
        title: l10n.legalSectionTitle,
        body: EmptyState(
          icon: Icons.description_outlined,
          title: l10n.legalNotFound,
        ),
      );
    }
    final document = ref.watch(legalDocumentProvider(known));
    final theme = Theme.of(context);
    final p = context.palette;
    return DetailScaffold(
      title: document.value?.title ?? legalTitle(l10n, known),
      body: document.when(
        data: (document) => SingleChildScrollView(
          key: const Key('legal.document'),
          padding: listPadding(context, top: 16),
          child: MarkdownBody(
            // The title is already in the bar above.
            data: document.content.replaceFirst(RegExp(r'^# .*\n+'), ''),
            onTapLink: (_, href, _) {
              if (href != null) _openLink(context, href);
            },
            styleSheet: MarkdownStyleSheet.fromTheme(theme).copyWith(
              p: theme.textTheme.bodyMedium?.copyWith(height: 1.5),
              listBullet: theme.textTheme.bodyMedium,
              h2: theme.textTheme.titleMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
              h2Padding: const EdgeInsets.only(top: 16),
              em: theme.textTheme.bodySmall?.copyWith(
                color: p.textSecondary,
                fontStyle: FontStyle.italic,
              ),
              a: TextStyle(color: p.brand, fontWeight: FontWeight.w600),
            ),
          ),
        ),
        error: (error, _) => ErrorState(
          error: error,
          fallback: l10n.legalLoadError,
          onRetry: () => ref.invalidate(legalDocumentProvider(known)),
        ),
        loading: () => const LoadingView(),
      ),
    );
  }

  // Another document opens in the app; anything else in the browser.
  void _openLink(BuildContext context, String href) {
    final path = Uri.parse(href).path;
    if (Routes.isLegalDocument(path)) {
      context.push(path);
      return;
    }
    final uri = Uri.tryParse(href);
    if (uri != null && uri.hasScheme) {
      launchUrl(uri, mode: LaunchMode.externalApplication);
    }
  }
}
