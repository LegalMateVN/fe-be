import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/lawyer.dart';
import '../../models/practice_profile.dart';
import '../../services/core/api_exception.dart';
import '../../state/practice_profile_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/dialogs.dart';
import '../ui/titled_card.dart';
import 'experience_row.dart';
import 'experience_sheet.dart';

// Education and work history, as the web's LawyerExperienceSection. Edited
// here only before the first approval (the admin reviews it with the rest
// of the profile); afterwards it changes through the credential update.
class PracticeExperienceCard extends ConsumerWidget {
  const PracticeExperienceCard({super.key, required this.profile});

  final MyPracticeProfile profile;

  Future<void> _edit(
    BuildContext context,
    WidgetRef ref,
    LawyerExperience? experience,
  ) {
    final l10n = AppLocalizations.of(context);
    return ExperienceSheet(
      experience: experience,
      title: experience == null
          ? l10n.practiceExperienceAddTitle
          : l10n.practiceExperienceEditTitle,
      description: l10n.practiceExperienceFormHint,
      onSave: (input) => ref
          .read(myPracticeProfileProvider.notifier)
          .saveExperience(experience?.id, input),
    ).show(context);
  }

  Future<void> _delete(
    BuildContext context,
    WidgetRef ref,
    LawyerExperience experience,
  ) async {
    final l10n = AppLocalizations.of(context);
    final confirmed = await showConfirmDialog(
      context,
      title: l10n.practiceExperienceDeleteTitle,
      message: l10n.practiceExperienceDeleteBody(
        experience.title,
        experience.organization,
      ),
      confirmLabel: l10n.practiceExperienceDelete,
      cancelLabel: l10n.cancel,
      destructive: true,
    );
    if (!confirmed || !context.mounted) return;
    try {
      await ref
          .read(myPracticeProfileProvider.notifier)
          .deleteExperience(experience.id);
    } on ApiException catch (error) {
      if (context.mounted) {
        showToast(context, error.message ?? l10n.practiceExperienceDeleteError);
      }
    }
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final canEdit = profile.permissions.canManageExperiences;
    return TitledCard(
      key: const Key('practice.experiences'),
      title: l10n.practiceExperienceTitle,
      actionLabel: canEdit ? l10n.practiceExperienceAdd : null,
      onAction: canEdit ? () => _edit(context, ref, null) : null,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            l10n.practiceExperienceSubtitle,
            style: theme.textTheme.bodySmall,
          ),
          if (profile.isApproved) ...[
            const SizedBox(height: Space.xs),
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Icon(Icons.lock_outline, size: 16, color: p.textSecondary),
                const SizedBox(width: Space.xxs),
                Expanded(
                  child: Text(
                    l10n.practiceExperienceLocked,
                    style: theme.textTheme.bodySmall,
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: Space.xs),
          if (profile.experiences.isEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: Space.sm),
              child: Text(
                l10n.practiceExperienceEmpty,
                textAlign: TextAlign.center,
                style: theme.textTheme.bodySmall,
              ),
            )
          else
            for (final (i, experience) in profile.experiences.indexed) ...[
              if (i > 0) Divider(height: 1, color: p.border),
              ExperienceRow(
                key: Key('practice.experience.${experience.id}'),
                experience: experience,
                trailing: canEdit
                    ? Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          IconButton(
                            key: Key(
                              'practice.experience.${experience.id}.edit',
                            ),
                            tooltip: l10n.practiceExperienceEdit,
                            icon: const Icon(Icons.edit_outlined, size: 20),
                            onPressed: () => _edit(context, ref, experience),
                          ),
                          IconButton(
                            key: Key(
                              'practice.experience.${experience.id}.delete',
                            ),
                            tooltip: l10n.practiceExperienceDelete,
                            icon: Icon(
                              Icons.delete_outline_rounded,
                              size: 20,
                              color: p.brand,
                            ),
                            onPressed: () => _delete(context, ref, experience),
                          ),
                        ],
                      )
                    : null,
              ),
            ],
        ],
      ),
    );
  }
}
