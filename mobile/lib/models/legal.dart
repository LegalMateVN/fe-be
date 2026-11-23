// The legal documents (backend src/modules/legal, the web's lib/legal.ts),
// in the order they are listed: everyone agrees to the first two at
// sign-up, a lawyer to all three.
enum LegalSlug {
  termsOfUse('terms-of-use'),
  privacyPolicy('privacy-policy'),
  lawyerTerms('lawyer-terms');

  const LegalSlug(this.value);

  final String value;

  static LegalSlug? parse(String value) {
    for (final slug in values) {
      if (slug.value == value) return slug;
    }
    return null;
  }
}

// GET /legal/:slug: the document as markdown, figures filled in.
class LegalDocument {
  const LegalDocument({
    required this.slug,
    required this.title,
    required this.version,
    required this.effectiveDate,
    required this.content,
  });

  final String slug;
  final String title;
  final String version;
  // yyyy-MM-dd.
  final String effectiveDate;
  final String content;

  factory LegalDocument.fromJson(Map<String, dynamic> json) => LegalDocument(
    slug: json['slug'] as String? ?? '',
    title: json['title'] as String? ?? '',
    version: json['version'] as String? ?? '',
    effectiveDate: json['effectiveDate'] as String? ?? '',
    content: json['content'] as String? ?? '',
  );
}
