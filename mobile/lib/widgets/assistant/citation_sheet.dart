import 'package:flutter/material.dart';

import '../../models/chat.dart';
import '../../theme/tokens/dimens.dart';

import 'package:go_router/go_router.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../router/routes.dart';
import '../ui/app_button.dart';
import '../ui/status_pill.dart';

// The quoted source of an answer: document, article / clause / point, text.
class CitationSheet extends StatelessWidget {
  const CitationSheet({super.key, required this.citation});

  final Citation citation;

  static Future<void> show(BuildContext context, Citation citation) =>
      showModalBottomSheet<void>(
        context: context,
        // Over the floating tab bar, not under it.
        useRootNavigator: true,
        isScrollControlled: true,
        useSafeArea: true,
        builder: (_) => CitationSheet(citation: citation),
      );

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final where = [
      citation.article,
      citation.clause,
      citation.point,
    ].whereType<String>().where((s) => s.isNotEmpty).join(', ');
    return DraggableScrollableSheet(
      expand: false,
      initialChildSize: 0.6,
      maxChildSize: 0.95,
      builder: (context, scroll) => ListView(
        controller: scroll,
        padding: const EdgeInsets.fromLTRB(Space.page, 0, Space.page, Space.xl),
        children: [
          Text(
            '[${citation.index}] ${citation.documentTitle ?? ''}',
            style: theme.textTheme.titleLarge,
          ),
          if (citation.isWeb) ...[
            const SizedBox(height: Space.xs),
            Align(
              alignment: Alignment.centerLeft,
              child: StatusPill(
                label: [
                  AppLocalizations.of(context).webSource,
                  if (citation.site != null) citation.site!,
                ].join(' · '),
                tone: StatusTone.warning,
              ),
            ),
            const SizedBox(height: Space.xs),
            Text(
              AppLocalizations.of(context).webSourceNote,
              style: theme.textTheme.bodySmall,
            ),
          ],
          if (where.isNotEmpty) ...[
            const SizedBox(height: Space.xs),
            Align(
              alignment: Alignment.centerLeft,
              child: StatusPill(label: where, tone: StatusTone.brand),
            ),
          ],
          const SizedBox(height: Space.md),
          SelectableText(citation.content, style: theme.textTheme.bodyMedium),
          if (citation.isWeb) ...[
            const SizedBox(height: Space.lg),
            AppButton(
              key: const Key('citation.openWebSource'),
              label: AppLocalizations.of(context).openWebSource,
              icon: Icons.open_in_new,
              variant: AppButtonVariant.outline,
              onPressed: () => launchUrl(
                Uri.parse(citation.url!),
                mode: LaunchMode.externalApplication,
              ),
            ),
          ] else if (citation.documentId != null) ...[
            const SizedBox(height: Space.lg),
            AppButton(
              key: const Key('citation.openDocument'),
              label: AppLocalizations.of(context).openSourceDocument,
              icon: Icons.picture_as_pdf_outlined,
              variant: AppButtonVariant.outline,
              onPressed: () {
                final router = GoRouter.of(context);
                Navigator.pop(context);
                router.push(
                  Routes.document(
                    citation.documentId!,
                    page: citation.page,
                    title: citation.documentTitle,
                  ),
                );
              },
            ),
          ],
        ],
      ),
    );
  }
}
