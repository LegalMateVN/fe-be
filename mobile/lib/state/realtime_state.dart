import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/auth_user.dart';
import '../models/conversation.dart';
import '../services/core/api_exception.dart';
import '../services/realtime_service.dart';
import '../utils/uuid.dart';
import 'auth_state.dart';

// Hùng (mobile-app.md §11): realtime for chat (step 6), as the web's
// realtime-store.ts without Agora yet. The device registers itself and
// heartbeats (which also keeps a lawyer online), and a poll timer bumps
// `syncTick` so every chat screen refetches. Agora Signaling will only make
// that tick come sooner; the messages always come from the backend.

final realtimeServiceProvider = Provider(
  (ref) => RealtimeService(ref.watch(apiClientProvider)),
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
  });

  // Bumped whenever something may have changed: the poll timer, coming
  // back to the app, or a screen asking (requestSync). Chat providers
  // watch it and refetch.
  final int syncTick;
  final RealtimeSession session;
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
    ref.onDispose(() {
      stopped = true;
      _poll?.cancel();
      _heartbeat?.cancel();
      _poll = _heartbeat = null;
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
      _poll = Timer.periodic(session.pollInterval, (_) {
        if (!_paused) requestSync();
      });
    });
    return const RealtimeState();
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
  void requestSync() => state = RealtimeState(
    syncTick: state.syncTick + 1,
    session: state.session,
  );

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
