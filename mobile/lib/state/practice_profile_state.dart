import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/lawyer.dart';
import '../models/practice_profile.dart';
import '../services/practice_profile_service.dart';
import 'account_state.dart';
import 'auth_state.dart';

// Hoàng (mobile-app.md §11): the lawyer's practice profile (step 8c).

final practiceProfileServiceProvider = Provider(
  (ref) => PracticeProfileService(ref.watch(apiClientProvider)),
);

final myPracticeProfileProvider =
    AsyncNotifierProvider.autoDispose<
      MyPracticeProfileController,
      MyPracticeProfile
    >(MyPracticeProfileController.new);

// The lawyer's own page as clients get it (the web's /lawyer/preview).
final myLawyerPreviewProvider =
    FutureProvider.autoDispose<({LawyerProfile lawyer, bool isListed})>(
      (ref) => ref.watch(practiceProfileServiceProvider).preview(),
    );

// The practice profile. Every change shows the profile the backend
// answers, or throws its refusal (ApiException) and leaves the profile as
// it was. The overview's review banner reads the same status, so it is
// refreshed after each change.
class MyPracticeProfileController extends AsyncNotifier<MyPracticeProfile> {
  PracticeProfileService get _api => ref.read(practiceProfileServiceProvider);

  @override
  Future<MyPracticeProfile> build() =>
      ref.watch(practiceProfileServiceProvider).profile();

  Future<void> _apply(Future<MyPracticeProfile> change) async {
    final updated = await change;
    if (!ref.mounted) return;
    state = AsyncData(updated);
    ref.invalidate(myLawyerOverviewProvider);
  }

  Future<void> saveInfo(PracticeInfoInput input) =>
      _apply(_api.updateInfo(input));

  // Adds an entry (id null) or edits one, before the first approval.
  Future<void> saveExperience(int? id, ExperienceInput input) => _apply(
    id == null ? _api.addExperience(input) : _api.updateExperience(id, input),
  );

  Future<void> deleteExperience(int id) => _apply(_api.deleteExperience(id));

  // Upload and delete answer only the document; the checklist changes
  // with them, so the profile is loaded again.
  Future<void> uploadDocument(LawyerDocumentType type, PracticeFile file) =>
      _apply(_api.uploadDocument(type, file).then((_) => _api.profile()));

  Future<void> deleteDocument(int id) =>
      _apply(_api.deleteDocument(id).then((_) => _api.profile()));

  Future<String> documentViewUrl(int id) => _api.documentViewUrl(id);

  Future<void> submit() => _apply(_api.submit());

  // Shows the checklist a refused submission came back with.
  void showMissing(List<ProfileRequirement> missing) {
    final current = state.value;
    if (current != null) state = AsyncData(current.withMissing(missing));
  }

  // ---- Credential update request ----

  Future<void> startCredentialUpdate() => _apply(_api.startCredentialUpdate());

  Future<void> saveCredentials(Credentials credentials) =>
      _apply(_api.updateCredentialUpdate(credentials: credentials));

  Future<void> setReplacedDocuments(List<int> ids) =>
      _apply(_api.updateCredentialUpdate(supersedeDocumentIds: ids));

  Future<void> setRemovedExperiences(List<int> ids) =>
      _apply(_api.updateCredentialUpdate(supersedeExperienceIds: ids));

  Future<void> uploadCredentialDocument(
    LawyerDocumentType type,
    PracticeFile file,
  ) => _apply(_api.uploadCredentialDocument(type, file));

  Future<void> deleteCredentialDocument(int id) =>
      _apply(_api.deleteCredentialDocument(id));

  // A new entry (replacing null) or a new version of `replacing`, whose old
  // entry is then marked for removal, as the web's proposeExperience.
  Future<void> proposeExperience(
    ExperienceInput input, {
    LawyerExperience? replacing,
  }) async {
    await _apply(_api.addCredentialExperience(input));
    final added = state.value;
    if (replacing == null || added == null || !ref.mounted) return;
    // Shown already, so a refusal of the second step keeps the new entry.
    final removed = <int>{
      for (final entry
          in added.credentialUpdate?.supersededExperiences ?? const [])
        entry.id,
      replacing.id,
    };
    return _apply(
      _api.updateCredentialUpdate(supersedeExperienceIds: removed.toList()),
    );
  }

  Future<void> deleteCredentialExperience(int id) =>
      _apply(_api.deleteCredentialExperience(id));

  // Unsaved field edits go first, so what is on screen is what gets sent.
  Future<void> submitCredentialUpdate({Credentials? unsaved}) => _apply(
    (unsaved == null
            ? Future<void>.value()
            : _api.updateCredentialUpdate(credentials: unsaved))
        .then((_) => _api.submitCredentialUpdate()),
  );

  Future<void> cancelCredentialUpdate() =>
      _apply(_api.cancelCredentialUpdate());
}
