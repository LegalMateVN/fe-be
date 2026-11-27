import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:pointycastle/digests/sha256.dart';

// PKCE (RFC 7636) for the sign-in with Google: the verifier stays in the
// app, only its S256 challenge goes to Keycloak, so a code caught on the
// way back is useless to anyone else.
class Pkce {
  Pkce._(this.verifier, this.challenge);

  factory Pkce.generate([Random? random]) {
    final verifier = randomUrlToken(32, random);
    return Pkce._(verifier, s256(verifier));
  }

  final String verifier;
  final String challenge;

  static String s256(String verifier) {
    final digest = SHA256Digest().process(
      Uint8List.fromList(ascii.encode(verifier)),
    );
    return _base64Url(digest);
  }
}

// `bytes` random bytes as base64url without padding (the state, the
// verifier).
String randomUrlToken(int bytes, [Random? random]) {
  final source = random ?? Random.secure();
  return _base64Url(
    Uint8List.fromList(List.generate(bytes, (_) => source.nextInt(256))),
  );
}

String _base64Url(List<int> bytes) =>
    base64Url.encode(bytes).replaceAll('=', '');
