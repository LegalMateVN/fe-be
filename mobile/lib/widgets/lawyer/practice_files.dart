import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../config/env.dart';
import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../models/practice_profile.dart';
import '../../services/core/api_exception.dart';
import '../../services/practice_profile_service.dart';
import '../../state/composer_state.dart';
import '../../state/practice_profile_state.dart';
import '../assistant/attach_sheet.dart';
import '../ui/dialogs.dart';
import '../ui/image_viewer.dart';

// Labels of the practice profile's enums, as the web's lib/lawyer.ts maps.
extension LawyerDocumentTypeLabel on LawyerDocumentType {
  String label(AppLocalizations l10n) => switch (this) {
    LawyerDocumentType.license => l10n.practiceDocumentLicense,
    LawyerDocumentType.barCard => l10n.practiceDocumentBarCard,
    LawyerDocumentType.idCard => l10n.practiceDocumentIdCard,
    LawyerDocumentType.degree => l10n.practiceDocumentDegree,
    LawyerDocumentType.other => l10n.practiceDocumentOther,
  };
}

extension ProfileRequirementLabel on ProfileRequirement {
  String label(AppLocalizations l10n) => switch (this) {
    ProfileRequirement.bio => l10n.practiceRequirementBio,
    ProfileRequirement.yearsOfExperience => l10n.practiceRequirementYears,
    ProfileRequirement.licenseNumber => l10n.practiceRequirementLicenseNumber,
    ProfileRequirement.barAssociation => l10n.practiceRequirementBarAssociation,
    ProfileRequirement.practiceAreas => l10n.practiceRequirementAreas,
    ProfileRequirement.licenseDocument =>
      l10n.practiceRequirementLicenseDocument,
    ProfileRequirement.barCardDocument =>
      l10n.practiceRequirementBarCardDocument,
  };
}

extension VerificationStatusLabel on VerificationStatus {
  String label(AppLocalizations l10n) => switch (this) {
    VerificationStatus.draft => l10n.practiceStatusDraft,
    VerificationStatus.pending => l10n.practiceStatusPending,
    VerificationStatus.approved => l10n.practiceStatusApproved,
    VerificationStatus.rejected => l10n.practiceStatusRejected,
  };
}

String requirementList(AppLocalizations l10n, List<ProfileRequirement> items) =>
    items.map((item) => item.label(l10n)).join(', ');

String formatFileSize(int bytes) => bytes < 1024 * 1024
    ? '${(bytes / 1024).round().clamp(1, 1024)} KB'
    : '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';

// Asks for a PDF, a photo from the gallery or a new photo, then checks it
// as the web does before uploading (the backend checks the bytes again).
// Null when nothing was picked, or after a toast saying why it can't go.
Future<PracticeFile?> pickPracticeFile(
  BuildContext context,
  WidgetRef ref,
) async {
  final l10n = AppLocalizations.of(context);
  // A field left focused would scroll the page back to it on return.
  FocusScope.of(context).unfocus();
  final source = await AttachSheet.show(
    context,
    documentsHint: l10n.practiceDocumentFormatHint,
  );
  if (source == null) return null;
  final picker = ref.read(attachmentPickerProvider);
  final file = switch (source) {
    AttachSource.documents => (await picker.pickDocuments(
      extensions: documentExtensions,
    )).firstOrNull,
    AttachSource.images => (await picker.pickImages()).firstOrNull,
    AttachSource.camera => await picker.takePhoto(),
  };
  if (file == null || !context.mounted) return null;
  final error = documentMimeType(file.name) == null
      ? l10n.practiceDocumentTypeNotAllowed
      : file.bytes.isEmpty
      ? l10n.practiceDocumentEmpty
      : file.bytes.length > documentMaxBytes
      ? l10n.practiceDocumentTooLarge
      : null;
  if (error != null) {
    showToast(context, error);
    return null;
  }
  return file;
}

// Opens a document on a fresh 5-minute link: a picture full screen in the
// app, a PDF in the phone's own viewer.
Future<void> openPracticeDocument(
  BuildContext context,
  WidgetRef ref,
  LawyerDocument document,
) async {
  final l10n = AppLocalizations.of(context);
  try {
    final url = Env.reachable(
      await ref
          .read(myPracticeProfileProvider.notifier)
          .documentViewUrl(document.id),
    );
    if (!context.mounted) return;
    if (document.isImage) return await showImageViewer(context, url);
    final opened = await launchUrl(
      Uri.parse(url),
      mode: LaunchMode.externalApplication,
    ).catchError((Object _) => false);
    if (!opened && context.mounted) {
      showToast(context, l10n.practiceDocumentViewError);
    }
  } on ApiException catch (error) {
    if (context.mounted) {
      showToast(context, error.message ?? l10n.practiceDocumentViewError);
    }
  }
}
