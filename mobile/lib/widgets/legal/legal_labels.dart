import '../../l10n/generated/app_localizations.dart';
import '../../models/legal.dart';

// A document's name, as the sign-up form and the Account tab show it
// before the document itself is loaded.
String legalTitle(AppLocalizations l10n, LegalSlug slug) => switch (slug) {
  LegalSlug.termsOfUse => l10n.legalTermsOfUse,
  LegalSlug.privacyPolicy => l10n.legalPrivacyPolicy,
  LegalSlug.lawyerTerms => l10n.legalLawyerTerms,
};
