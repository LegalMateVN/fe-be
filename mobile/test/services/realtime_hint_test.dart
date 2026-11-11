import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/conversation.dart';
import 'package:legalmate/services/realtime_hint.dart';

import '../support/fakes_messaging.dart';

// Signed Agora Signaling hints (step 6b), checked as the web's hint.ts.
void main() {
  const before = 1800000030;
  late int keyFetches;
  late HintVerifier verifier;

  HintVerifier verifierWith(HintVerificationKey key) => HintVerifier(() async {
    keyFetches += 1;
    return key;
  });

  setUp(() {
    keyFetches = 0;
    verifier = verifierWith(
      const HintVerificationKey(
        keyId: hintKeyId,
        algorithm: 'RS256',
        publicKey: hintPublicKey,
      ),
    );
  });

  test('accepts a fresh hint once, fetching the key once', () async {
    expect(await verifier.accept(hintFirst, hintMe, before), isTrue);
    // The same event again is a replay.
    expect(await verifier.accept(hintFirst, hintMe, before), isFalse);
    expect(await verifier.accept(hintSecond, hintMe, before), isTrue);
    expect(keyFetches, 1);
  });

  test('refuses an expired hint', () async {
    expect(await verifier.accept(hintFirst, hintMe, 1800000060), isFalse);
  });

  test('refuses a hint signed for someone else', () async {
    expect(await verifier.accept(hintForSomeoneElse, hintMe, before), isFalse);
    expect(
      await verifier.accept(hintForSomeoneElse, 'cd' * 32, before),
      isTrue,
    );
  });

  test('refuses another type, a tampered payload or garbage', () async {
    expect(await verifier.accept(hintWrongType, hintMe, before), isFalse);

    final envelope = jsonDecode(hintFirst) as Map<String, dynamic>;
    final forged = base64Url
        .encode(
          utf8.encode(
            jsonEncode({
              'schema_version': 1,
              'type': 'realtime.sync_required',
              'event_id': '55555555-5555-4555-8555-555555555555',
              'issued_at': 1800000000,
              'expires_at': 1900000000,
            }),
          ),
        )
        .replaceAll('=', '');
    expect(
      await verifier.accept(
        jsonEncode({...envelope, 'payload': forged}),
        hintMe,
        before,
      ),
      isFalse,
    );
    expect(
      await verifier.accept(
        jsonEncode({...envelope, 'signature': 'AAAA'}),
        hintMe,
        before,
      ),
      isFalse,
    );
    expect(await verifier.accept('not json', hintMe, before), isFalse);
    expect(await verifier.accept('{"keyId": 1}', hintMe, before), isFalse);
  });

  test('never trusts a key id the backend does not hand out', () async {
    final envelope = jsonDecode(hintFirst) as Map<String, dynamic>;
    final other = jsonEncode({...envelope, 'keyId': 'f' * 64});
    expect(await verifier.accept(other, hintMe, before), isFalse);
    expect(keyFetches, 1);
    // Junk with unknown ids does not hit the backend again for a minute.
    final another = jsonEncode({...envelope, 'keyId': 'e' * 64});
    expect(await verifier.accept(another, hintMe, before + 30), isFalse);
    expect(keyFetches, 1);
    expect(await verifier.accept(another, hintMe, before + 60), isFalse);
    expect(keyFetches, 2);

    final wrongAlgorithm = verifierWith(
      const HintVerificationKey(
        keyId: hintKeyId,
        algorithm: 'ES256',
        publicKey: hintPublicKey,
      ),
    );
    expect(await wrongAlgorithm.accept(hintFirst, hintMe, before), isFalse);
  });
}
