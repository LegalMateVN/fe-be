import 'dart:async';
import 'dart:convert';

import 'package:agora_rtm/agora_rtm.dart';

import '../models/conversation.dart';

// What the connection reports back (frontend/lib/realtime/agora-signaling.ts).
class SignalingCallbacks {
  const SignalingCallbacks({
    required this.onDirectMessage,
    required this.onConnected,
    required this.onDisconnected,
  });

  // A direct (user-channel) message arrived. The caller verifies it.
  final void Function(String payload, String rtmUserId) onDirectMessage;
  // Logged in, or logged in again after a drop: hints may have been
  // missed, so reconcile.
  final void Function() onConnected;
  final void Function() onDisconnected;
}

// One device's connection to the hint channel. An interface so tests can
// stand in for Agora, whose plugin only runs on a phone.
abstract class SignalingConnection {
  Future<void> start();
  Future<void> stop();
}

typedef SignalingFactory = SignalingConnection Function(
  Future<SignalingToken> Function() fetchToken,
  SignalingCallbacks callbacks,
);

class SignalingException implements Exception {
  const SignalingException(this.operation, this.reason);

  final String operation;
  final String reason;

  @override
  String toString() => 'SignalingException($operation: $reason)';
}

// Agora Signaling (RTM 2.x) as a transport for the backend's hints only
// (phase2-data-model.md §4, realtime). No message content ever travels
// through it, and no Agora type leaves this file.
//
// Agora allows one connection per identity, and the identity is derived
// from this sign-in's device id, so the app never fights itself. The SDK
// reconnects by itself; this wrapper renews the token before it expires
// and logs in again once when the link fails for good.
class AgoraSignaling implements SignalingConnection {
  AgoraSignaling(this._fetchToken, this._callbacks);

  final Future<SignalingToken> Function() _fetchToken;
  final SignalingCallbacks _callbacks;
  RtmClient? _client;
  String? _rtmUserId;
  // Set for good by stop(): one connection serves one sign-in.
  bool _stopped = false;
  bool _reloginTried = false;

  @override
  Future<void> start() async {
    if (_stopped || _client != null) return;
    final credential = await _fetchToken();
    if (_stopped) return;
    final (status, client) = await RTM(credential.appId, credential.rtmUserId);
    if (status.error) {
      await client.release();
      throw SignalingException(status.operation, status.reason);
    }
    if (_stopped) {
      await client.release();
      return;
    }
    _client = client;
    _rtmUserId = credential.rtmUserId;

    // Listened to before login: some events arrive during it.
    client.addListener(
      message: _onMessage,
      token: (event) {
        if (event.eventType == RtmTokenEventType.willExpire) {
          unawaited(_renew());
        }
      },
      linkState: _onLinkState,
    );

    final (login, _) = await client.login(credential.token);
    if (login.error) {
      await _close();
      throw SignalingException(login.operation, login.reason);
    }
  }

  @override
  Future<void> stop() async {
    _stopped = true;
    await _close();
  }

  Future<void> _close() async {
    final client = _client;
    _client = null;
    _rtmUserId = null;
    if (client == null) return;
    try {
      await client.logout();
    } catch (_) {
      // Already gone; nothing to do.
    }
    try {
      await client.release();
    } catch (_) {}
  }

  void _onMessage(MessageEvent event) {
    // Only a direct message can be a hint for us.
    if (event.channelType != RtmChannelType.user) return;
    final bytes = event.message;
    final rtmUserId = _rtmUserId;
    if (bytes == null || rtmUserId == null) return;
    _callbacks.onDirectMessage(
      utf8.decode(bytes, allowMalformed: true),
      rtmUserId,
    );
  }

  void _onLinkState(LinkStateEvent event) {
    if (_stopped) return;
    if (event.currentState == RtmLinkState.connected) {
      _reloginTried = false;
      _callbacks.onConnected();
      return;
    }
    _callbacks.onDisconnected();
    // One retry with a fresh token, so a lasting failure does not spin.
    if (event.currentState == RtmLinkState.failed && !_reloginTried) {
      _reloginTried = true;
      unawaited(_restart());
    }
  }

  Future<void> _renew() async {
    final client = _client;
    if (client == null || _stopped) return;
    try {
      final credential = await _fetchToken();
      await client.renewToken(credential.token);
    } catch (_) {
      // The next failed link state logs in again with a fresh token.
    }
  }

  Future<void> _restart() async {
    await _close();
    try {
      await start();
    } catch (_) {
      // Staying on the polling fallback is a working chat, just not
      // instant.
    }
  }
}
