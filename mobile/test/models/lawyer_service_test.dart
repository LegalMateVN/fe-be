import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/lawyer_service.dart';

import '../support/fakes_lawyer_area.dart';

void main() {
  final services = MyServices.fromJson(myServicesJson());
  final rules = services.rules;

  test('reads the services, areas and rules', () {
    expect(services.services.single.isActive, isTrue);
    expect(services.services.single.practiceArea.id, 4);
    expect(services.practiceAreas, hasLength(2));
    expect(services.canAdd, isTrue);
    expect(services.byId(1)?.name, 'Land title check');
    expect(services.byId(9), isNull);
  });

  test('durations follow the step up to four hours', () {
    expect(rules.durations(), [30, 60, 90, 120, 150, 180, 210, 240]);
    // A service kept from before the admin changed the step.
    expect(rules.durations(current: 45), contains(45));
  });

  test('what the lawyer keeps and the allowed prices', () {
    expect(rules.earning(280000), 252000);
    expect(rules.earning(333333), 300000);
    expect(rules.priceInRange(50000), isTrue);
    expect(rules.priceInRange(49999), isFalse);
    expect(rules.priceInRange(10000001), isFalse);
  });

  test('no practice area means no service can be added', () {
    expect(
      MyServices.fromJson(myServicesJson(areas: const [])).canAdd,
      isFalse,
    );
  });
}
