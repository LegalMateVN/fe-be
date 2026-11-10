import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/lawyer_query.dart';

void main() {
  test('only the filters set are sent, with the price range bounds', () {
    const query = LawyerQuery(
      search: '  Tuấn ',
      practiceArea: 'dat-dai',
      price: PriceRange.from300kTo500k,
      minRating: 4.5,
      availableNow: true,
      sort: LawyerSort.priceAsc,
    );

    expect(query.toParams(), {
      'search': 'Tuấn',
      'practiceArea': 'dat-dai',
      'minPrice': 300000,
      'maxPrice': 500000,
      'minRating': 4.5,
      'availableNow': true,
      'sort': 'price_asc',
    });
    expect(const LawyerQuery().toParams(), {'sort': 'rating'});
    expect(
      const LawyerQuery(price: PriceRange.over1m).toParams()['maxPrice'],
      isNull,
    );
  });

  test('counts the filters and clears them, keeping search and sort', () {
    const query = LawyerQuery(
      search: 'Nam',
      province: 'Hà Nội',
      minRating: 4,
      availableNow: true,
      sort: LawyerSort.reviews,
    );

    expect(query.filterCount, 3);
    expect(
      query.clearFilters(),
      const LawyerQuery(search: 'Nam', sort: LawyerSort.reviews),
    );
    expect(query.copyWith(province: () => null).filterCount, 2);
  });
}
