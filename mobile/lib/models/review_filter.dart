// How the public reviews of a lawyer are narrowed and ordered, as the
// query of GET /lawyers/:slug/reviews (backend QueryReviewsDto) and the
// filters of the web's LawyerReviewsSection.
enum ReviewSort {
  newest('newest'),
  highest('highest'),
  lowest('lowest');

  const ReviewSort(this.value);

  final String value;
}

class ReviewFilter {
  const ReviewFilter({
    this.rating,
    this.withComment = false,
    this.sort = ReviewSort.newest,
    this.query = '',
  });

  // 1 to 5; null = every rating.
  final int? rating;
  final bool withComment;
  final ReviewSort sort;
  // Words of the comment, accents and case aside.
  final String query;

  // Narrowed, as opposed to only re-ordered.
  bool get isNarrowed => rating != null || withComment || query.isNotEmpty;

  ReviewFilter copyWith({
    int? Function()? rating,
    bool? withComment,
    ReviewSort? sort,
    String? query,
  }) => ReviewFilter(
    rating: rating != null ? rating() : this.rating,
    withComment: withComment ?? this.withComment,
    sort: sort ?? this.sort,
    query: query ?? this.query,
  );

  Map<String, Object> toQuery() => {
    'sort': sort.value,
    'rating': ?rating,
    if (withComment) 'withComment': 'true',
    if (query.isNotEmpty) 'q': query,
  };

  // A family key of the reviews list, so compared by value.
  @override
  bool operator ==(Object other) =>
      other is ReviewFilter &&
      other.rating == rating &&
      other.withComment == withComment &&
      other.sort == sort &&
      other.query == query;

  @override
  int get hashCode => Object.hash(rating, withComment, sort, query);
}
