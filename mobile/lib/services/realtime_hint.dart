import 'dart:convert';
import 'dart:typed_data';

import 'package:pointycastle/asn1.dart';
import 'package:pointycastle/export.dart';

import '../models/conversation.dart';

// Must match HintSignerService on the backend.
const _hintDomain = 'legalmate.signaling.hint.v1';
const _schemaVersion = 1;
const _typeSyncRequired = 'realtime.sync_required';

// Enough to cover a burst; the oldest ids are dropped.
const _maxSeenEvents = 500;

// How long an unknown key id waits before the backend is asked again.
const _missBackoffSeconds = 60;

// DER prefix of the SHA-256 DigestInfo (RS256 = RSASSA-PKCS1-v1_5).
const _sha256DigestId = '0609608648016503040201';

// Checks the signed, content-free hints the backend sends over Agora
// Signaling (phase2-data-model.md §4, realtime), as the web's
// lib/realtime/hint.ts.
//
// Anyone inside the same Agora app can publish to our user channel, so a
// hint is only acted on when:
//   - its RS256 signature over `domain\0keyId\0ourRtmUserId\0payload`
//     verifies with the key the BACKEND handed us over HTTPS (never a key
//     that came with the hint),
//   - it has not expired, and
//   - its event id has not been seen before.
//
// A hint never carries content; a valid one only means "call chat-sync".
class HintVerifier {
  HintVerifier(this._fetchKey);

  final Future<HintVerificationKey> Function() _fetchKey;
  final _keys = <String, RSAPublicKey>{};
  // Insertion-ordered, so the first one is the oldest.
  final _seen = <String>{};
  int? _missedAt;

  Future<bool> accept(String message, String rtmUserId, int nowSeconds) async {
    final envelope = _decodeObject(message);
    if (envelope == null) return false;
    final keyId = envelope['keyId'];
    final payload = envelope['payload'];
    final signature = envelope['signature'];
    if (keyId is! String || payload is! String || signature is! String) {
      return false;
    }
    if (keyId.isEmpty || payload.isEmpty || signature.isEmpty) return false;

    final key = await _keyFor(keyId, nowSeconds);
    if (key == null) return false;
    final signed = utf8.encode(
      '$_hintDomain\x00$keyId\x00$rtmUserId\x00$payload',
    );
    if (!_verify(key, signed, signature)) return false;

    final Map<String, dynamic>? body;
    try {
      body = _decodeObject(utf8.decode(_base64Url(payload)));
    } on FormatException {
      return false;
    }
    if (body == null) return false;
    final eventId = body['event_id'];
    final expiresAt = body['expires_at'];
    if (body['schema_version'] != _schemaVersion) return false;
    if (body['type'] != _typeSyncRequired) return false;
    if (eventId is! String || eventId.isEmpty) return false;
    if (expiresAt is! num || expiresAt <= nowSeconds) return false;
    if (!_seen.add(eventId)) return false;
    if (_seen.length > _maxSeenEvents) _seen.remove(_seen.first);
    return true;
  }

  bool _verify(RSAPublicKey key, Uint8List message, String signature) {
    try {
      final signer = RSASigner(SHA256Digest(), _sha256DigestId)
        ..init(false, PublicKeyParameter<RSAPublicKey>(key));
      return signer.verifySignature(
        message,
        RSASignature(_base64Url(signature)),
      );
    } catch (_) {
      // Malformed base64 or a signature of the wrong length.
      return false;
    }
  }

  // Cached by key id, so rotating the signing key makes us fetch the new
  // one once and nothing else changes. After the backend has answered with
  // a different key, unknown ids are not asked about again for a minute:
  // anyone in the Agora app can send us junk, and each one must not cost a
  // request to the backend.
  Future<RSAPublicKey?> _keyFor(String keyId, int nowSeconds) async {
    final cached = _keys[keyId];
    if (cached != null) return cached;
    final missedAt = _missedAt;
    if (missedAt != null && nowSeconds - missedAt < _missBackoffSeconds) {
      return null;
    }
    try {
      final descriptor = await _fetchKey();
      if (descriptor.keyId != keyId || descriptor.algorithm != 'RS256') {
        _missedAt = nowSeconds;
        return null;
      }
      final key = parseSpkiRsaPublicKey(_base64Url(descriptor.publicKey));
      _keys[keyId] = key;
      return key;
    } catch (_) {
      return null;
    }
  }
}

// An RSA public key from DER SubjectPublicKeyInfo:
// SEQUENCE { SEQUENCE { rsaEncryption, NULL }, BIT STRING { SEQUENCE { n, e } } }.
RSAPublicKey parseSpkiRsaPublicKey(Uint8List der) {
  final spki = ASN1Parser(der).nextObject() as ASN1Sequence;
  final algorithm = spki.elements![0] as ASN1Sequence;
  final oid = algorithm.elements![0] as ASN1ObjectIdentifier;
  if (oid.objectIdentifierAsString != '1.2.840.113549.1.1.1') {
    throw const FormatException('not an RSA key');
  }
  final bits = spki.elements![1] as ASN1BitString;
  final rsa =
      ASN1Parser(Uint8List.fromList(bits.stringValues!)).nextObject()
          as ASN1Sequence;
  final modulus = (rsa.elements![0] as ASN1Integer).integer!;
  final exponent = (rsa.elements![1] as ASN1Integer).integer!;
  return RSAPublicKey(modulus, exponent);
}

Map<String, dynamic>? _decodeObject(String text) {
  try {
    final value = jsonDecode(text);
    return value is Map<String, dynamic> ? value : null;
  } on FormatException {
    return null;
  }
}

Uint8List _base64Url(String value) =>
    base64Url.decode(base64Url.normalize(value));
