// The filters of GET /lawyers (frontend LawyerDirectoryQuery). Every field
// null means "any".

enum LawyerSort {
  rating('rating'),
  reviews('reviews'),
  experience('experience'),
  priceAsc('price_asc'),
  priceDesc('price_desc');

  const LawyerSort(this.value);

  final String value;
}

// The web's price presets ("min-max" VND, open end): a lawyer matches when
// one of their services is in the range.
enum PriceRange {
  under300k(null, 300000),
  from300kTo500k(300000, 500000),
  from500kTo1m(500000, 1000000),
  over1m(1000000, null);

  const PriceRange(this.min, this.max);

  final int? min;
  final int? max;
}

const ratingFilters = [4.5, 4.0, 3.0];

class LawyerQuery {
  const LawyerQuery({
    this.search,
    this.practiceArea,
    this.province,
    this.price,
    this.minRating,
    this.availableNow = false,
    this.sort = LawyerSort.rating,
  });

  final String? search;
  // Practice area slug.
  final String? practiceArea;
  // An exact value of GET /lawyers/provinces.
  final String? province;
  final PriceRange? price;
  final double? minRating;
  // Can take an instant consultation right now.
  final bool availableNow;
  final LawyerSort sort;

  // Filters set, the search box and the sort left out: drives the badge on
  // the filter button.
  int get filterCount => [
    practiceArea,
    province,
    price,
    minRating,
    if (availableNow) true,
  ].nonNulls.length;

  LawyerQuery copyWith({
    String? Function()? search,
    String? Function()? practiceArea,
    String? Function()? province,
    PriceRange? Function()? price,
    double? Function()? minRating,
    bool? availableNow,
    LawyerSort? sort,
  }) => LawyerQuery(
    search: search != null ? search() : this.search,
    practiceArea: practiceArea != null ? practiceArea() : this.practiceArea,
    province: province != null ? province() : this.province,
    price: price != null ? price() : this.price,
    minRating: minRating != null ? minRating() : this.minRating,
    availableNow: availableNow ?? this.availableNow,
    sort: sort ?? this.sort,
  );

  LawyerQuery clearFilters() => LawyerQuery(search: search, sort: sort);

  Map<String, dynamic> toParams() => {
    if (search?.trim().isNotEmpty ?? false) 'search': search!.trim(),
    'practiceArea': ?practiceArea,
    'province': ?province,
    'minPrice': ?price?.min,
    'maxPrice': ?price?.max,
    'minRating': ?minRating,
    if (availableNow) 'availableNow': true,
    'sort': sort.value,
  };

  @override
  bool operator ==(Object other) =>
      other is LawyerQuery &&
      other.search == search &&
      other.practiceArea == practiceArea &&
      other.province == province &&
      other.price == price &&
      other.minRating == minRating &&
      other.availableNow == availableNow &&
      other.sort == sort;

  @override
  int get hashCode => Object.hash(
    search,
    practiceArea,
    province,
    price,
    minRating,
    availableNow,
    sort,
  );
}
