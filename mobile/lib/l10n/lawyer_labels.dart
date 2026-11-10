import '../models/lawyer_query.dart';
import '../utils/format.dart';
import 'generated/app_localizations.dart';

// Labels of the lawyer search's sort orders and price presets.
extension LawyerLabels on AppLocalizations {
  String sortLabel(LawyerSort sort) => switch (sort) {
    LawyerSort.rating => sortRating,
    LawyerSort.reviews => sortReviews,
    LawyerSort.experience => sortExperience,
    LawyerSort.priceAsc => sortPriceAsc,
    LawyerSort.priceDesc => sortPriceDesc,
  };

  String priceLabel(PriceRange range) {
    String vnd(int amount) => formatVnd(amount, localeName);
    return switch ((range.min, range.max)) {
      (null, final int max) => priceUnder(vnd(max)),
      (final int min, null) => priceOver(vnd(min)),
      (final int min, final int max) => priceBetween(vnd(min), vnd(max)),
      _ => '',
    };
  }
}
