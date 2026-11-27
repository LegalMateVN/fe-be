import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/utils/pkce.dart';

void main() {
  test('S256 matches the example of RFC 7636, appendix B', () {
    expect(
      Pkce.s256('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk'),
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  test('a verifier Keycloak accepts: 43 URL-safe characters', () {
    final pkce = Pkce.generate(Random(1));

    expect(pkce.verifier, matches(RegExp(r'^[A-Za-z0-9_-]{43}$')));
    expect(pkce.challenge, Pkce.s256(pkce.verifier));
    expect(Pkce.generate().verifier, isNot(Pkce.generate().verifier));
  });
}
