import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../models/legal.dart';
import '../../router/routes.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/layout/list_page_scaffold.dart';
import '../../widgets/legal/legal_labels.dart';
import '../../widgets/ui/menu_tile.dart';

// Account → Terms & policies (the web's section on the account page): the
// documents that apply to this account — a lawyer's include the rules for
// lawyers — and when it agreed to them at sign-up.
class LegalDocumentsScreen extends ConsumerWidget {
  const LegalDocumentsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final auth = ref.watch(authControllerProvider);
    final isLawyer = auth is SignedIn && auth.user.role == UserRole.lawyer;
    final profile = ref.watch(userProfileProvider).value;
    final acceptedAt = profile?.termsAcceptedAt;
    final version = profile?.termsVersion;
    final slugs = [
      for (final slug in LegalSlug.values)
        if (slug != LegalSlug.lawyerTerms || isLawyer) slug,
    ];
    return DetailScaffold(
      title: l10n.legalSectionTitle,
      body: ListView(
        padding: listPadding(context, top: Space.md),
        children: [
          if (acceptedAt != null && version != null) ...[
            Text(
              l10n.legalAcceptedOn(
                version,
                DateFormat.yMd(Localizations.localeOf(context).toLanguageTag())
                    .format(acceptedAt.toLocal()),
              ),
              key: const Key('legal.acceptedOn'),
              style: Theme.of(context).textTheme.bodySmall
                  ?.copyWith(color: p.textSecondary),
            ),
            const SizedBox(height: Space.md),
          ],
          for (final slug in slugs) ...[
            MenuTile(
              key: Key('legal.${slug.value}'),
              icon: Icons.description_outlined,
              title: legalTitle(l10n, slug),
              onTap: () => context.push(Routes.legalDocument(slug.value)),
            ),
            const SizedBox(height: Space.sm),
          ],
        ],
      ),
    );
  }
}
