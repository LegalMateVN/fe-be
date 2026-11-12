import 'dart:async';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/call.dart';
import '../models/conversation.dart';
import '../services/call_media.dart';
import '../services/call_ringtone.dart';
import '../services/call_service.dart';
import '../services/core/api_exception.dart';
import 'auth_state.dart';
import 'messaging_state.dart';
import 'realtime_state.dart';

// Hùng (mobile-app.md §11): voice and video calls (step 7), as the web's
// use-call.ts, app/call/[slug] and call-ringer.tsx. The backend owns the
// call: who is calling, whether it was answered, when ringing gives up.
// The room's `activeCall` (refetched on every sync) is what the screens
// follow; the media layer only carries the microphone and camera.

final callServiceProvider = Provider(
  (ref) => CallService(ref.watch(apiClientProvider)),
);

// How a call reaches Agora RTC; tests swap it out.
final callMediaFactoryProvider = Provider<CallMediaFactory>(
  (ref) => AgoraCallMedia.new,
);

final callRingtoneProvider = Provider<CallRingtone>(
  (ref) => SystemCallRingtone(),
);

// What went wrong, in words the screen can pick.
enum CallProblem { microphone, camera, failed }

enum CallBusy { connect, end }

class CallState {
  const CallState({
    this.room,
    this.loadError,
    this.joined = false,
    this.muted = false,
    this.cameraOn = false,
    this.speakerOn = false,
    this.remotePresent = false,
    this.remoteVideo = false,
    this.busy,
    this.problem,
    this.apiError,
    this.over = false,
  });

  final ChatRoom? room;
  final ApiException? loadError;
  // Whether OUR microphone is in the channel. Separate from the room's
  // activeCall, which is the call on the server.
  final bool joined;
  final bool muted;
  final bool cameraOn;
  final bool speakerOn;
  final bool remotePresent;
  final bool remoteVideo;
  final CallBusy? busy;
  final CallProblem? problem;
  // The backend refused the call (shown with its own message).
  final ApiException? apiError;
  // The call was on here and has ended: told apart from "no call yet",
  // which is what the screen arrives to start.
  final bool over;

  ActiveCall? get activeCall => room?.activeCall;

  CallState copyWith({
    ChatRoom? room,
    ApiException? loadError,
    bool? joined,
    bool? muted,
    bool? cameraOn,
    bool? speakerOn,
    bool? remotePresent,
    bool? remoteVideo,
    CallBusy? Function()? busy,
    CallProblem? Function()? problem,
    ApiException? Function()? apiError,
    bool? over,
  }) => CallState(
    room: room ?? this.room,
    loadError: loadError ?? this.loadError,
    joined: joined ?? this.joined,
    muted: muted ?? this.muted,
    cameraOn: cameraOn ?? this.cameraOn,
    speakerOn: speakerOn ?? this.speakerOn,
    remotePresent: remotePresent ?? this.remotePresent,
    remoteVideo: remoteVideo ?? this.remoteVideo,
    busy: busy == null ? this.busy : busy(),
    problem: problem == null ? this.problem : problem(),
    apiError: apiError == null ? this.apiError : apiError(),
    over: over ?? this.over,
  );
}

// Which call screen: the conversation, and whether it opens as video.
typedef CallArgs = ({String conversationSlug, bool withVideo});

final callProvider = NotifierProvider.autoDispose
    .family<CallController, CallState, CallArgs>(CallController.new);

// One call screen. Opening it IS pressing call, or answering: both are
// the same request and the backend works out which (§4). Leaving it is
// hanging up, as closing the web's call window is.
class CallController extends Notifier<CallState> {
  CallController(this.args);

  final CallArgs args;

  CallMedia? _media;
  // The join was sent once; after that the buttons are in charge.
  bool _joinedOnce = false;
  // We were in the call at some point: its disappearance means it ended.
  bool _wasInCall = false;
  // The call is ours to end when the screen goes (we sent a join), and
  // nobody has ended it yet.
  bool _engaged = false;
  bool _ended = false;
  Timer? _ringTimeout;

  CallService get _service => ref.read(callServiceProvider);

  // The room's consultation, kept outside `state` for the dispose hook.
  String? _roomConsultation;

  String? get _consultationSlug => _roomConsultation;

  @override
  CallState build() {
    ref.listen(syncTickProvider, (_, _) => _load());
    // Read now: a disposing provider may not touch Ref or state.
    final service = ref.read(callServiceProvider);
    final realtime = ref.read(realtimeProvider.notifier);
    ref.onDispose(() {
      _ringTimeout?.cancel();
      final media = _media;
      _media = null;
      unawaited(media?.stop());
      final slug = _roomConsultation;
      if (_engaged && !_ended && slug != null) {
        // Fire and forget: the screen is gone. The backend's sweep would
        // close the call a minute later anyway; this makes it prompt.
        unawaited(
          service
              .end(slug)
              .then<void>((_) {}, onError: (Object _) {})
              .whenComplete(realtime.requestSync),
        );
      }
    });
    Future.microtask(_load);
    return const CallState();
  }

  Future<void> reload() => _load();

  Future<void> _load() async {
    try {
      final room = await ref
          .read(conversationServiceProvider)
          .room(args.conversationSlug);
      if (!ref.mounted) return;
      _roomConsultation = room.activeConsultation?.slug ?? _roomConsultation;
      state = state.copyWith(room: room);
      _follow(room);
    } on ApiException catch (error) {
      if (!ref.mounted) return;
      if (state.room == null) state = state.copyWith(loadError: error);
    }
  }

  // What the server says about the call, and what follows from it here.
  void _follow(ChatRoom room) {
    if (!_joinedOnce && room.canCall && room.activeConsultation != null) {
      _joinedOnce = true;
      unawaited(connect(withVideo: args.withVideo));
      return;
    }
    final call = room.activeCall;
    // Ended somewhere else: the other side hung up, or the sweep closed
    // it. Our media follows the server's word.
    if (call == null && _wasInCall && state.busy == null) {
      _ended = true;
      unawaited(_leaveMedia());
      state = state.copyWith(over: true);
    }
    // Our own ringing gives up when its time is up, rather than wait for
    // the sweep (and is recorded as the caller giving up).
    _ringTimeout?.cancel();
    if (call != null && call.mine && call.ringing && state.busy == null) {
      final left = call.ringingUntil.difference(DateTime.now());
      _ringTimeout = Timer(
        left.isNegative ? Duration.zero : left,
        () => unawaited(hangUp()),
      );
    }
  }

  Future<void> connect({bool withVideo = false}) async {
    final slug = _consultationSlug;
    if (slug == null || state.busy != null) return;
    state = state.copyWith(
      busy: () => CallBusy.connect,
      problem: () => null,
      apiError: () => null,
    );
    try {
      final credential = await _service.join(slug);
      _engaged = true;
      if (!ref.mounted) return;
      final media = _media ??= ref.read(callMediaFactoryProvider)(
        CallMediaCallbacks(
          onRemotePresent: (present) {
            if (!ref.mounted) return;
            state = state.copyWith(remotePresent: present);
            // Somebody picked up or left: ask the backend now rather than
            // at the next poll.
            ref.read(realtimeProvider.notifier).requestSync();
          },
          onRemoteVideo: (present) {
            if (ref.mounted) state = state.copyWith(remoteVideo: present);
          },
          onTokenExpiring: () async {
            try {
              return (await _service.join(slug)).token;
            } on ApiException {
              return null;
            }
          },
          onFailed: () {
            if (ref.mounted) {
              state = state.copyWith(problem: () => CallProblem.failed);
            }
          },
        ),
      );
      await media.start(credential);
      if (!ref.mounted) return;
      _wasInCall = true;
      // A video call is held away from the ear; a voice call at it.
      await media.setSpeakerOn(withVideo);
      state = state.copyWith(joined: true, speakerOn: withVideo);
      if (withVideo) {
        // A refused camera must not take the call down: it is still a
        // call, just without a picture.
        try {
          await media.setCameraOn(true);
          if (ref.mounted) state = state.copyWith(cameraOn: true);
        } on CallStartError {
          if (ref.mounted) {
            state = state.copyWith(problem: () => CallProblem.camera);
          }
        }
      }
      if (!ref.mounted) return;
      state = state.copyWith(busy: () => null);
      _announce();
    } on CallStartError catch (error) {
      if (!ref.mounted) return;
      // The call exists on the server but we cannot speak in it, so take
      // it down instead of leaving the other side ringing.
      state = state.copyWith(
        busy: () => null,
        problem: () => error.kind == CallFailure.microphone
            ? CallProblem.microphone
            : CallProblem.failed,
      );
      await _endOnServer(slug);
    } on ApiException catch (error) {
      if (!ref.mounted) return;
      state = state.copyWith(busy: () => null, apiError: () => error);
      _announce();
    }
  }

  // Joining again after a failure (a refused microphone, a dropped link).
  Future<void> retry() => connect(withVideo: args.withVideo);

  // True when the call was ended here (the screen then closes).
  Future<bool> hangUp() async {
    final slug = _consultationSlug;
    if (slug == null || state.busy == CallBusy.end) return false;
    _ringTimeout?.cancel();
    state = state.copyWith(busy: () => CallBusy.end);
    await _leaveMedia();
    await _endOnServer(slug);
    if (!ref.mounted) return true;
    state = state.copyWith(busy: () => null, over: true, joined: false);
    return true;
  }

  Future<void> _endOnServer(String slug) async {
    try {
      await _service.end(slug);
    } on ApiException {
      // Already over on the server; the sweep closes anything left.
    }
    _ended = true;
    _announce();
  }

  Future<void> _leaveMedia() async {
    final media = _media;
    _media = null;
    await media?.stop();
    if (!ref.mounted) return;
    state = state.copyWith(
      joined: false,
      muted: false,
      cameraOn: false,
      remotePresent: false,
      remoteVideo: false,
    );
  }

  // Nobody rings us about our own call, so every other screen (the room
  // behind, the ringer) learns it started or ended by asking again.
  void _announce() {
    if (ref.mounted) ref.read(realtimeProvider.notifier).requestSync();
  }

  Future<void> toggleMute() async {
    final next = !state.muted;
    state = state.copyWith(muted: next);
    await _media?.setMuted(next);
  }

  // Turning the camera on can be refused on its own; the call carries on
  // with sound when it is.
  Future<void> toggleCamera() async {
    final media = _media;
    if (media == null) return;
    final next = !state.cameraOn;
    try {
      await media.setCameraOn(next);
      if (!ref.mounted) return;
      state = state.copyWith(cameraOn: next, problem: () => null);
      // Turning video on moves the sound off the ear, as phones do.
      if (next && !state.speakerOn) await toggleSpeaker();
    } on CallStartError {
      if (!ref.mounted) return;
      state = state.copyWith(
        cameraOn: false,
        problem: () => CallProblem.camera,
      );
    }
  }

  Future<void> toggleSpeaker() async {
    final next = !state.speakerOn;
    state = state.copyWith(speakerOn: next);
    await _media?.setSpeakerOn(next);
  }

  Future<void> switchCamera() async => _media?.switchCamera();

  // The pictures, drawn by the media layer.
  CallMedia? get media => _media;
}

// ---------------------------------------------------------------------------
// The ringer: "somebody is calling you" on every screen, not only in the
// room (the web's CallRinger), while the app is open. Push (step 9) is
// what reaches a phone in the background.

class IncomingCallState {
  const IncomingCallState({this.call, this.dismissedId});

  final CurrentCall? call;
  // Turned down with "Để sau": still answerable from the room, it just
  // stops taking over the screen.
  final int? dismissedId;

  CurrentCall? get visible =>
      call != null && call!.call.callId != dismissedId ? call : null;
}

final incomingCallProvider =
    NotifierProvider<IncomingCallController, IncomingCallState>(
      IncomingCallController.new,
    );

class IncomingCallController extends Notifier<IncomingCallState> {
  // A call rings for 45 seconds, so this has to be short on its own; the
  // hint sent with the call makes it immediate on top.
  static const pollInterval = Duration(seconds: 5);

  Timer? _poll;
  Timer? _ringEnd;
  bool _busy = false;

  @override
  IncomingCallState build() {
    final userId = ref.watch(chatUserIdProvider);
    ref.onDispose(() {
      _poll?.cancel();
      _ringEnd?.cancel();
    });
    if (userId == null) return const IncomingCallState();
    ref.listen(syncTickProvider, (_, _) => _load());
    _poll = Timer.periodic(pollInterval, (_) {
      if (!ref.read(realtimeProvider.notifier).paused) _load();
    });
    Future.microtask(_load);
    return const IncomingCallState();
  }

  Future<void> _load() async {
    CurrentCall? current;
    try {
      current = await ref.read(callServiceProvider).current();
    } on ApiException {
      return;
    }
    if (!ref.mounted) return;
    // Only a call from the other side that we have not picked up yet.
    final ringing = current != null && current.call.incoming ? current : null;
    state = IncomingCallState(call: ringing, dismissedId: state.dismissedId);
    // Ringing gives up on its own; the card goes with it rather than wait
    // for the next poll.
    _ringEnd?.cancel();
    if (ringing != null) {
      final left = ringing.call.ringingUntil.difference(DateTime.now());
      _ringEnd = Timer(
        (left.isNegative ? Duration.zero : left) +
            const Duration(milliseconds: 500),
        _load,
      );
    }
  }

  // Picked up: the call screen is what actually joins.
  void answered() => dismiss();

  void dismiss() {
    final call = state.call;
    if (call != null) {
      state = IncomingCallState(call: call, dismissedId: call.call.callId);
    }
  }

  Future<void> decline() async {
    final call = state.call;
    if (call == null || _busy) return;
    _busy = true;
    try {
      await ref.read(callServiceProvider).end(call.consultationSlug);
      if (!ref.mounted) return;
      state = IncomingCallState(dismissedId: state.dismissedId);
      ref.read(realtimeProvider.notifier).requestSync();
    } on ApiException {
      await _load();
    } finally {
      _busy = false;
    }
  }
}
