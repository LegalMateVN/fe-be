import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/practice_profile.dart';
import '../../router/routes.dart';
import '../../services/core/api_exception.dart';
import '../../state/lawyer_state.dart';
import '../../state/practice_profile_state.dart';
import '../../theme/tokens/dimens.dart';
import '../../widgets/lawyer/credential_update_card.dart';
import '../../widgets/lawyer/practice_documents_card.dart';
import '../../widgets/lawyer/practice_experience_card.dart';
import '../../widgets/lawyer/practice_files.dart';
import '../../widgets/lawyer/practice_info_form.dart';
import '../../widgets/lawyer/practice_status_card.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/ui/circle_icon_button.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/state_views.dart';

// The lawyer's practice profile (mobile-app.md §8.3, step 8c), the web's
// /lawyer/profile: review status and "Gửi duyệt", professional
// information, education and work, credential documents, and once
// approved the credential update request.
class LawyerPracticeScreen extends ConsumerStatefulWidget {
  const LawyerPracticeScreen({super.key});

  @override
  ConsumerState<LawyerPracticeScreen> createState() =>
      _LawyerPracticeScreenState();
}

class _LawyerPracticeScreenState extends ConsumerState<LawyerPracticeScreen> {
  var _submitting = false;
  String? _submitError;

  Future<void> _submit() async {
    final l10n = AppLocalizations.of(context);
    final controller = ref.read(myPracticeProfileProvider.notifier);
    setState(() {
      _submitting = true;
      _submitError = null;
    });
    try {
      await controller.submit();
      if (mounted) showToast(context, l10n.practiceSubmitted);
    } on ApiException catch (error) {
      // An incomplete profile comes back as 400 with what is missing: the
      // checklist shows it, and the message names it.
      final data = error.data;
      final missing = error.statusCode == 400 && data is Map
          ? ProfileRequirement.parseList(data['missingRequirements'])
          : const <ProfileRequirement>[];
      if (missing.isNotEmpty) controller.showMissing(missing);
      if (mounted) {
        final message = error.message ?? l10n.practiceSubmitError;
        setState(
          () => _submitError = missing.isEmpty
              ? message
              : '$message: ${requirementList(l10n, missing)}',
        );
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    // Any later change to the profile makes an old refusal stale.
    ref.listen(myPracticeProfileProvider, (_, _) {
      if (_submitError != null && !_submitting) {
        setState(() => _submitError = null);
      }
    });
    final profile = ref.watch(myPracticeProfileProvider);
    final areas = ref.watch(practiceAreasProvider);
    final data = profile.value;
    return DetailScaffold(
      title: l10n.lawyerPracticeTitle,
      actions: [
        CircleIconButton(
          key: const Key('practice.preview'),
          icon: Icons.visibility_outlined,
          tooltip: l10n.practicePreviewAction,
          onPressed: () => context.push(Routes.lawyerPreview),
        ),
      ],
      body: data == null
          ? profile.hasError
                ? ErrorState(
                    error: profile.error,
                    fallback: l10n.practiceLoadError,
                    onRetry: () => ref.invalidate(myPracticeProfileProvider),
                  )
                : const LoadingView()
          : RefreshIndicator(
              onRefresh: () {
                ref.invalidate(practiceAreasProvider);
                return ref.refresh(myPracticeProfileProvider.future);
              },
              // Not a lazy list: a card scrolled off screen would lose
              // unsaved edits, or drop a file picked while it was away.
              child: SingleChildScrollView(
                key: const Key('practice.list'),
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.fromLTRB(
                  Space.page,
                  Space.md,
                  Space.page,
                  Space.xl,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      l10n.practiceIntro,
                      style: Theme.of(context).textTheme.bodyMedium,
                    ),
                    const SizedBox(height: Space.md),
                    PracticeStatusCard(
                      profile: data,
                      submitting: _submitting,
                      submitError: _submitError,
                      onSubmit: _submit,
                    ),
                    const SizedBox(height: Space.md),
                    PracticeInfoForm(
                      key: ValueKey(data.verificationStatus),
                      profile: data,
                      practiceAreas: areas.value ?? const [],
                    ),
                    const SizedBox(height: Space.md),
                    PracticeExperienceCard(profile: data),
                    const SizedBox(height: Space.md),
                    PracticeDocumentsCard(profile: data),
                    if (data.isApproved) ...[
                      const SizedBox(height: Space.md),
                      CredentialUpdateCard(
                        key: ValueKey(
                          '${data.credentialUpdate?.id}-'
                          '${data.credentialUpdate?.status}',
                        ),
                        profile: data,
                        practiceAreas: areas.value ?? const [],
                      ),
                    ],
                  ],
                ),
              ),
            ),
    );
  }
}
