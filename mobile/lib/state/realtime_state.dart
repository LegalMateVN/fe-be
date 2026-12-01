import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/auth_user.dart';
import '../models/conversation.dart';
import '../services/core/api_exception.dart';
import '../services/realtime_hint.dart';
import '../services/realtime_service.dart';
import '../services/realtime_signaling.dart';
import '../utils/uuid.dart';
import 'auth_state.dart';

// Hùng (mobile-app.md §11): realtime for chat (steps 6 and 6b), as the
// web's realtime-store.ts. The device registers itself and heartbeats
// (which also keeps a lawyer online), and a poll timer bumps `syncTick` so
// every chat screen refetches. When the backend has Agora configured, a
// verified Signaling hint bumps it at once; the poll stays as the fallback
// and the safety net for a hint that never arrived. The messages always
// come from the backend over REST.

final realtimeServiceProvider = Provider(
  (ref) => RealtimeService(ref.watch(apiClientProvider)),
);

// How the device reaches the hint channel; tests swap Agora out.
final signalingFactoryProvider = Provider<SignalingFactory>(
  (ref) => AgoraSignaling.new,
);

// The signed-in client's or lawyer's id; null for guests and admins, who
// have no chat.
final chatUserIdProvider = Provider<String?>((ref) {
  final auth = ref.watch(authControllerProvider);
  if (auth is! SignedIn) return null;
  return switch (auth.user.role) {
    UserRole.user || UserRole.lawyer => auth.user.id,
    _ => null,
  };
});

class RealtimeState {
  const RealtimeState({
    this.syncTick = 0,
    this.session = RealtimeSession.fallback,
    this.connected = false,
  });

  // Bumped whenever something may have changed: the poll timer, coming
  // back to the app, or a screen asking (requestSync). Chat providers
  // watch it and refetch.
  final int syncTick;
  final RealtimeSession session;
  // True only while Agora Signaling is connected. False means the poll
  // timer alone is carrying the chat.
  final bool connected;

  RealtimeState copyWith({
    int? syncTick,
    RealtimeSession? session,
    bool? connected,
  }) => RealtimeState(
    syncTick: syncTick ?? this.syncTick,
    session: session ?? this.session,
    connected: connected ?? this.connected,
  );
}

final realtimeProvider = NotifierProvider<RealtimeController, RealtimeState>(
  RealtimeController.new,
);

// The device's realtime connection while a client or lawyer is signed in.
// Rebuilt for each user; signing out stops the timers and unregisters.
class RealtimeController extends Notifier<RealtimeState> {
  Timer? _poll;
  Timer? _heartbeat;
  // Polling pauses while the app is in the background (the web skips
  // hidden tabs); coming back syncs at once.
  bool _paused = false;

  @override
  RealtimeState build() {
    final userId = ref.watch(chatUserIdProvider);
    if (userId == null) return const RealtimeState();
    final service = ref.read(realtimeServiceProvider);
    // One id per sign-in: the backend lets a registration lapse when its
    // heartbeat stops, so an id is never reused across accounts.
    final deviceId = uuidV4();
    var stopped = false;
    var registered = false;
    SignalingConnection? signaling;
    ref.onDispose(() {
      stopped = true;
      _poll?.cancel();
      _heartbeat?.cancel();
      _poll = _heartbeat = null;
      unawaited(signaling?.stop().catchError((Object _) {}));
      // Best effort: after sign-out the token may already be gone, and the
      // registration then lapses on its own.
      if (registered) {
        unawaited(service.forget(deviceId).catchError((Object _) {}));
      }
    });
    Future.microtask(() async {
      final session = await _register(service, deviceId);
      registered = !identical(session, RealtimeSession.fallback);
      if (stopped) return;
      state = RealtimeState(syncTick: state.syncTick + 1, session: session);
      _heartbeat = Timer.periodic(
        session.heartbeatInterval,
        (_) => _register(service, deviceId),
      );
      // Runs whether or not Agora is connected: it is the fallback, and
      // the safety net for a hint that never arrived.
      _poll = Timer.periodic(session.pollInterval, (_) {
        if (!_paused) requestSync();
      });
      if (!session.realtimeEnabled) return;
      final connection = signaling = _openSignaling(
        service,
        deviceId,
        isStopped: () => stopped,
      );
      try {
        await connection.start();
      } catch (_) {
        // Chat keeps working on the poll timer.
        if (!stopped) state = state.copyWith(connected: false);
      }
    });
    return const RealtimeState();
  }

  SignalingConnection _openSignaling(
    RealtimeService service,
    String deviceId, {
    required bool Function() isStopped,
  }) {
    final verifier = HintVerifier(service.hintVerificationKey);
    // The backend's clock minus ours, from the last token, so a hint's
    // expiry is judged against the server.
    var serverOffset = Duration.zero;
    return ref.read(signalingFactoryProvider)(
      () async {
        final credential = await service.signalingToken(deviceId);
        serverOffset = credential.serverTime.difference(DateTime.now());
        return credential;
      },
      SignalingCallbacks(
        onDirectMessage: (payload, rtmUserId) async {
          final now =
              DateTime.now().add(serverOffset).millisecondsSinceEpoch ~/ 1000;
          // A hint carries nothing; only a valid, unseen one is worth a
          // round trip. In the background it waits: coming back syncs.
          final valid = await verifier.accept(payload, rtmUserId, now);
          if (valid && !isStopped() && !_paused) requestSync();
        },
        onConnected: () {
          if (isStopped()) return;
          // Hints may have been missed while away.
          state = state.copyWith(connected: true);
          requestSync();
        },
        onDisconnected: () {
          if (!isStopped()) state = state.copyWith(connected: false);
        },
      ),
    );
  }

  Future<RealtimeSession> _register(
    RealtimeService service,
    String deviceId,
  ) async {
    try {
      return await service.register(deviceId);
    } on ApiException {
      // Chat still works on the default timer; the heartbeat tries again.
      return RealtimeSession.fallback;
    }
  }

  // Tells every chat screen to refetch what it shows.
  // Safe after sign-out: a screen closing late may still ask.
  void requestSync() {
    if (!ref.mounted) return;
    state = state.copyWith(syncTick: state.syncTick + 1);
  }

  // True while the app is in the background.
  bool get paused => _paused;

  void pause() => _paused = true;

  void resume() {
    if (!_paused) return;
    _paused = false;
    requestSync();
  }
}

// What chat providers watch to refetch.
final syncTickProvider = Provider<int>(
  (ref) => ref.watch(realtimeProvider.select((state) => state.syncTick)),
);
