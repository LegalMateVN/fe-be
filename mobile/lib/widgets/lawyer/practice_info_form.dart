import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/practice_area.dart';
import '../../models/practice_profile.dart';
import '../../services/core/api_exception.dart';
import '../../state/practice_profile_state.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../ui/app_button.dart';
import '../ui/form_banner.dart';
import '../ui/titled_card.dart';
import 'practice_fields.dart';

// The professional information, as the web's LawyerProfileForm: edited
// directly only before the first approval. Locked while the review runs;
// once approved it shows what is live, and every change goes through the
// profile update request (CredentialUpdateCard). The page keys it by the
// review status, so the fields refill after a submit or an approval but
// keep unsaved edits when only documents change.
class PracticeInfoForm extends ConsumerStatefulWidget {
  const PracticeInfoForm({
    super.key,
    required this.profile,
    required this.practiceAreas,
  });

  final MyPracticeProfile profile;
  // The areas lawyers can pick (GET /practice-areas).
  final List<PracticeArea> practiceAreas;

  @override
  ConsumerState<PracticeInfoForm> createState() => _PracticeInfoFormState();
}

class _PracticeInfoFormState extends ConsumerState<PracticeInfoForm> {
  late PracticeFieldsValue _value = (
    input: widget.profile.values.toInput(),
    yearsValid: true,
  );
  // Bumped after a save, so the fields refill from the answer.
  var _generation = 0;
  var _saving = false;
  String? _error;
  var _saved = false;

  void _changed(PracticeFieldsValue value) {
    _value = value;
    if (_saved || _error != null) {
      setState(() {
        _saved = false;
        _error = null;
      });
    }
  }

  Future<void> _save() async {
    final l10n = AppLocalizations.of(context);
    // The fields are refilled from the answer: a focused one would bring
    // the keyboard back up.
    FocusScope.of(context).unfocus();
    if (!_value.yearsValid) {
      setState(() => _error = l10n.practiceYearsInvalid);
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
      _saved = false;
    });
    try {
      await ref.read(myPracticeProfileProvider.notifier).saveInfo(_value.input);
      if (!mounted) return;
      final saved = ref.read(myPracticeProfileProvider).value;
      setState(() {
        if (saved != null) {
          _value = (input: saved.values.toInput(), yearsValid: true);
          _generation++;
        }
        _saving = false;
        _saved = true;
      });
    } on ApiException catch (caught) {
      if (mounted) {
        setState(() {
          _saving = false;
          _error = caught.message ?? l10n.practiceSaveError;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final profile = widget.profile;
    final editable = profile.permissions.canEditProfile;
    return TitledCard(
      key: const Key('practice.info'),
      title: l10n.practiceInfoTitle,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            editable
                ? l10n.practiceInfoSubtitle
                : profile.isApproved
                ? l10n.practiceInfoApproved
                : l10n.practiceInfoLocked,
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
                    l10n.practiceInfoApprovedHint,
                    key: const Key('practice.lockedApproved'),
                    style: theme.textTheme.bodySmall,
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: Space.md),
          PracticeFields(
            // Locked: the live profile, which an approved update request
            // changes without a status change.
            key: editable ? ValueKey(_generation) : ValueKey(profile.values),
            initial: profile.values,
            practiceAreas: widget.practiceAreas,
            readOnly: !editable || _saving,
            keyPrefix: 'practice',
            onChanged: _changed,
          ),
          if (editable) ...[
            const SizedBox(height: Space.md),
            if (_error != null) ...[
              FormBanner.error(_error!, key: const Key('practice.infoError')),
              const SizedBox(height: Space.xs),
            ],
            if (_saved) ...[
              FormBanner.success(
                l10n.practiceSaved,
                key: const Key('practice.infoSaved'),
              ),
              const SizedBox(height: Space.xs),
            ],
            AppButton(
              key: const Key('practice.save'),
              label: l10n.practiceSave,
              icon: Icons.save_outlined,
              variant: AppButtonVariant.brand,
              loading: _saving,
              onPressed: _save,
            ),
          ],
        ],
      ),
    );
  }
}
