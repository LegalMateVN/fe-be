// The short form in lawyer responses and the full list of GET
// /practice-areas alike (frontend/types/practice-area.ts).
class PracticeArea {
  const PracticeArea({
    required this.id,
    required this.name,
    required this.nameEn,
    required this.slug,
  });

  final int id;
  final String name;
  final String nameEn;
  final String slug;

  // nameEn for English, else the Vietnamese name, as practiceAreaName on
  // the web.
  String label(String languageCode) => languageCode == 'en' ? nameEn : name;

  factory PracticeArea.fromJson(Map<String, dynamic> json) => PracticeArea(
    id: (json['id'] as num).toInt(),
    name: json['name'] as String? ?? '',
    nameEn: json['nameEn'] as String? ?? json['name'] as String? ?? '',
    slug: json['slug'] as String? ?? '',
  );
}
