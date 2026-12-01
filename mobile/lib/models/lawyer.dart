import 'practice_area.dart';

// Mirrors the public shapes of frontend/types/lawyer.ts (backend
// lawyer.mapper.ts): approved lawyers only, no contact or license details.

enum AvailabilityStatus {
  offline,
  online,
  availableNow,
  busy;

  static AvailabilityStatus parse(Object? value) => switch (value) {
    'online' => online,
    'available_now' => availableNow,
    'busy' => busy,
    _ => offline,
  };
}

List<PracticeArea> _areas(Object? json) => (json as List? ?? const [])
    .map((area) => PracticeArea.fromJson(area as Map<String, dynamic>))
    .toList();

double _double(Object? value) => (value as num?)?.toDouble() ?? 0;
int _int(Object? value) => (value as num?)?.toInt() ?? 0;

// A card of GET /lawyers.
class LawyerSummary {
  const LawyerSummary({
    required this.slug,
    required this.name,
    required this.practiceAreas,
    required this.avgRating,
    required this.reviewCount,
    required this.completedCount,
    required this.availability,
    this.avatarUrl,
    this.bio,
    this.yearsOfExperience,
    this.lawFirm,
    this.province,
    this.priceFrom,
  });

  final String slug;
  final String name;
  final String? avatarUrl;
  final String? bio;
  final int? yearsOfExperience;
  final String? lawFirm;
  final String? province;
  final List<PracticeArea> practiceAreas;
  final double avgRating;
  final int reviewCount;
  final int completedCount;
  final AvailabilityStatus availability;
  // Cheapest active service (VND), null when there is none.
  final int? priceFrom;

  factory LawyerSummary.fromJson(Map<String, dynamic> json) => LawyerSummary(
    slug: json['slug'] as String,
    name: json['name'] as String? ?? '',
    avatarUrl: json['avatarUrl'] as String?,
    bio: json['bio'] as String?,
    yearsOfExperience: (json['yearsOfExperience'] as num?)?.toInt(),
    lawFirm: json['lawFirm'] as String?,
    province: json['province'] as String?,
    practiceAreas: _areas(json['practiceAreas']),
    avgRating: _double(json['avgRating']),
    reviewCount: _int(json['reviewCount']),
    completedCount: _int(json['completedCount']),
    availability: AvailabilityStatus.parse(json['availabilityStatus']),
    priceFrom: (json['priceFrom'] as num?)?.toInt(),
  );
}

enum ExperienceType { education, work }

class LawyerExperience {
  const LawyerExperience({
    required this.id,
    required this.type,
    required this.title,
    required this.organization,
    this.address,
    this.fromDate,
    this.toDate,
  });

  final int id;
  final ExperienceType type;
  final String title;
  final String organization;
  final String? address;
  // yyyy-MM-dd; toDate null = to the present.
  final String? fromDate;
  final String? toDate;

  factory LawyerExperience.fromJson(Map<String, dynamic> json) =>
      LawyerExperience(
        id: _int(json['id']),
        type: json['type'] == 'education'
            ? ExperienceType.education
            : ExperienceType.work,
        title: json['title'] as String? ?? '',
        organization: json['organization'] as String? ?? '',
        address: json['address'] as String?,
        fromDate: json['fromDate'] as String?,
        toDate: json['toDate'] as String?,
      );
}

class LawyerService {
  const LawyerService({
    required this.id,
    required this.name,
    required this.allowsCall,
    required this.durationMinutes,
    required this.price,
    required this.allowScheduled,
    required this.allowInstant,
    required this.practiceArea,
    this.description,
  });

  final int id;
  final String name;
  final String? description;
  // Chat is always possible; a call only when this is true.
  final bool allowsCall;
  final int durationMinutes;
  final int price;
  final bool allowScheduled;
  final bool allowInstant;
  final PracticeArea practiceArea;

  factory LawyerService.fromJson(Map<String, dynamic> json) => LawyerService(
    id: _int(json['id']),
    name: json['name'] as String? ?? '',
    description: json['description'] as String?,
    allowsCall: json['allowsCall'] as bool? ?? false,
    durationMinutes: _int(json['durationMinutes']),
    price: _int(json['price']),
    allowScheduled: json['allowScheduled'] as bool? ?? false,
    allowInstant: json['allowInstant'] as bool? ?? false,
    practiceArea: PracticeArea.fromJson(
      json['practiceArea'] as Map<String, dynamic>,
    ),
  );
}

// GET /lawyers/:slug.
class LawyerProfile extends LawyerSummary {
  const LawyerProfile({
    required super.slug,
    required super.name,
    required super.practiceAreas,
    required super.avgRating,
    required super.reviewCount,
    required super.completedCount,
    required super.availability,
    super.avatarUrl,
    super.bio,
    super.yearsOfExperience,
    super.lawFirm,
    super.province,
    super.priceFrom,
    required this.isAcceptingRequests,
    required this.experiences,
    required this.services,
    required this.ratingBreakdown,
    this.commentedReviewCount = 0,
    this.barAssociation,
    this.memberSince,
  });

  final String? barAssociation;
  final bool isAcceptingRequests;
  final DateTime? memberSince;
  final List<LawyerExperience> experiences;
  final List<LawyerService> services;
  // Visible reviews per star, 1 to 5.
  final Map<int, int> ratingBreakdown;
  // Of reviewCount, the ones with a comment.
  final int commentedReviewCount;

  factory LawyerProfile.fromJson(Map<String, dynamic> json) {
    final summary = LawyerSummary.fromJson(json);
    final breakdown = json['ratingBreakdown'] as Map<String, dynamic>? ?? {};
    return LawyerProfile(
      slug: summary.slug,
      name: summary.name,
      avatarUrl: summary.avatarUrl,
      bio: summary.bio,
      yearsOfExperience: summary.yearsOfExperience,
      lawFirm: summary.lawFirm,
      province: summary.province,
      practiceAreas: summary.practiceAreas,
      avgRating: summary.avgRating,
      reviewCount: summary.reviewCount,
      completedCount: summary.completedCount,
      availability: summary.availability,
      priceFrom: summary.priceFrom,
      barAssociation: json['barAssociation'] as String?,
      isAcceptingRequests: json['isAcceptingRequests'] as bool? ?? false,
      memberSince: DateTime.tryParse(json['memberSince'] as String? ?? ''),
      experiences: (json['experiences'] as List? ?? const [])
          .map((e) => LawyerExperience.fromJson(e as Map<String, dynamic>))
          .toList(),
      services: (json['services'] as List? ?? const [])
          .map((s) => LawyerService.fromJson(s as Map<String, dynamic>))
          .toList(),
      ratingBreakdown: {
        for (var star = 1; star <= 5; star++) star: _int(breakdown['$star']),
      },
      commentedReviewCount: _int(json['commentedReviewCount']),
    );
  }
}

// GET /lawyers/:slug/reviews.
class LawyerReview {
  const LawyerReview({
    required this.id,
    required this.rating,
    required this.createdAt,
    required this.serviceName,
    this.comment,
    this.reviewerName,
  });

  final int id;
  final int rating;
  final String? comment;
  final DateTime createdAt;
  // Masked ("Nguyễn V. A."), null when the reviewer chose anonymous.
  final String? reviewerName;
  final String serviceName;

  factory LawyerReview.fromJson(Map<String, dynamic> json) => LawyerReview(
    id: _int(json['id']),
    rating: _int(json['rating']),
    comment: json['comment'] as String?,
    createdAt: DateTime.parse(json['createdAt'] as String),
    reviewerName: json['reviewerName'] as String?,
    serviceName: json['serviceName'] as String? ?? '',
  );
}

class Province {
  const Province(this.name, this.count);

  final String name;
  final int count;
}
