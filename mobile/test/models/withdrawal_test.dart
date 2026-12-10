import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/withdrawal.dart';

import '../support/fakes_wallet.dart';

void main() {
  group('Withdrawal.fromJson', () {
    test('reads the LMW code the backend sends', () {
      final withdrawal = Withdrawal.fromJson(withdrawalJson(id: 42));
      expect(withdrawal.code, 'LMW42');
    });

    test('falls back to LMW<id> when an older backend sends no code', () {
      final json = withdrawalJson(id: 7)..remove('code');
      expect(Withdrawal.fromJson(json).code, 'LMW7');
    });
  });
}
