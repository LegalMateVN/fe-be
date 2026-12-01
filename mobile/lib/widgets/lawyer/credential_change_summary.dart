import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../models/practice_profile.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/status_pill.dart';
import 'experience_row.dart';
import 'practice_documents_card.dart';
import 'practice_files.dart';

// Old → new for a submitted or approved profile update, as the web's
// CredentialChangeSummary. Replaced documents and removed entries are
// labelled as kept: an approved update never deletes them.
class CredentialChangeSummary extends StatelessWidget {
  const CredentialChangeSummary({super.key, required this.update});

  final CredentialUpdate update;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final decided = update.status == CredentialUpdateStatus.approved;
    final language = l10n.localeName;
    String? areas(ProfileValues values) => values.practiceAreas.isEmpty
        ? null
        : [for (final area in values.practiceAreas) area.label(language)]
              .join(', ');
    final was = update.previous;
    final proposed = update.proposed;
    final fields = [
      (
        'licenseNumber',
        l10n.practiceLicenseNumber,
        was.licenseNumber,
        proposed.licenseNumber,
      ),
      (
        'barAssociation',
        l10n.barAssociation,
        was.barAssociation,
        proposed.barAssociation,
      ),
      (
        'years',
        l10n.practiceYears,
        was.yearsOfExperience?.toString(),
        proposed.yearsOfExperience?.toString(),
      ),
      ('province', l10n.practiceProvince, was.province, proposed.province),
      ('lawFirm', l10n.practiceLawFirm, was.lawFirm, proposed.lawFirm),
      ('areas', l10n.practiceAreasLabel, areas(was), areas(proposed)),
      ('bio', l10n.practiceBio, was.bio, proposed.bio),
    ];
    Widget heading(String text) => Padding(
      padding: const EdgeInsets.only(top: Space.md, bottom: 2),
      child: Text(text, style: theme.textTheme.titleSmall),
    );
    Widget empty(String text) => Padding(
      padding: const EdgeInsets.only(top: Space.xxs),
      child: Text(text, style: theme.textTheme.bodySmall),
    );
    final hasExperiences =
        update.newExperiences.isNotEmpty ||
        update.supersededExperiences.isNotEmpty;
    return Column(
      key: const Key('credential.summary'),
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        for (final (key, label, before, after) in fields)
          Container(
            key: Key('credential.summary.$key'),
            margin: const EdgeInsets.only(top: Space.xs),
            padding: const EdgeInsets.all(Space.sm),
            decoration: BoxDecoration(
              border: Border.all(color: p.border),
              borderRadius: BorderRadius.circular(Radii.sm),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label, style: theme.textTheme.bodySmall),
                const SizedBox(height: 2),
                if (before == after)
                  Text(
                    '${before ?? '-'} · ${l10n.credentialUpdateUnchanged}',
                    style: theme.textTheme.bodyMedium,
                  )
                else ...[
                  Text(
                    '${decided ? l10n.credentialUpdateBefore : l10n.credentialUpdateCurrent}: ${before ?? '-'}',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: p.textSecondary,
                      decoration: TextDecoration.lineThrough,
                    ),
                  ),
                  Text(
                    '${decided ? l10n.credentialUpdateAfter : l10n.credentialUpdateProposed}: ${after ?? '-'}',
                    style: theme.textTheme.bodyMedium?.copyWith(
                      color: p.success,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ],
            ),
          ),
        if (hasExperiences) ...[
          heading(l10n.credentialUpdateNewExperiences),
          if (update.newExperiences.isEmpty)
            empty(l10n.credentialUpdateNoNewExperiences),
          for (final entry in update.newExperiences)
            _badgedExperience(
              entry,
              StatusPill(
                label: l10n.credentialUpdateNewBadge,
                tone: StatusTone.success,
              ),
            ),
          heading(l10n.credentialUpdateRemovedExperiences),
          if (update.supersededExperiences.isEmpty)
            empty(l10n.credentialUpdateNoRemovedExperiences),
          for (final entry in update.supersededExperiences)
            _badgedExperience(
              entry,
              StatusPill(
                label: l10n.credentialUpdateRemovedBadge,
                tone: StatusTone.warning,
              ),
            ),
        ],
        heading(l10n.credentialUpdateNewDocuments),
        if (update.newDocuments.isEmpty)
          empty(l10n.credentialUpdateNoNewDocuments),
        for (final document in update.newDocuments)
          DocumentTile(
            key: Key('credential.summary.new.${document.id}'),
            document: document,
            title: document.type.label(l10n),
            subtitle: '${document.fileName} · ${formatFileSize(document.size)}',
            badge: StatusPill(
              label: l10n.credentialUpdateNewBadge,
              tone: StatusTone.success,
            ),
          ),
        heading(l10n.credentialUpdateReplacedDocuments),
        if (update.supersededDocuments.isEmpty)
          empty(l10n.credentialUpdateNoReplacedDocuments),
        for (final document in update.supersededDocuments)
          DocumentTile(
            key: Key('credential.summary.replaced.${document.id}'),
            document: document,
            title: document.type.label(l10n),
            subtitle: '${document.fileName} · ${formatFileSize(document.size)}',
            muted: true,
            badge: StatusPill(
              label: l10n.credentialUpdateOldBadge,
              tone: StatusTone.warning,
            ),
          ),
      ],
    );
  }

  static Widget _badgedExperience(LawyerExperience entry, Widget badge) =>
      Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          ExperienceRow(experience: entry),
          Padding(padding: const EdgeInsets.only(left: 42), child: badge),
        ],
      );
}
