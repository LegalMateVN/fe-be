import 'dart:async';

import 'package:agora_rtc_engine/agora_rtc_engine.dart';
import 'package:flutter/widgets.dart';
import 'package:permission_handler/permission_handler.dart';

import '../models/call.dart';

// Which part of a call could not start, so the screen can say "allow the
// microphone" rather than a generic failure (the web's CallStartError).
enum CallFailure { microphone, camera, connection }

class CallStartError implements Exception {
  const CallStartError(this.kind);

  final CallFailure kind;

  @override
  String toString() => 'CallStartError($kind)';
}

// What the media layer reports back (the web's VoiceCallCallbacks).
class CallMediaCallbacks {
  const CallMediaCallbacks({
    required this.onRemotePresent,
    required this.onRemoteVideo,
    required this.onTokenExpiring,
    required this.onFailed,
  });

  // The other side joined the channel, or left it.
  final void Function(bool present) onRemotePresent;
  // The other side turned their camera on or off.
  final void Function(bool present) onRemoteVideo;
  // The token is about to run out mid-call (a consultation can outlive
  // one): hand back the next, or null to let the call drop.
  final Future<String?> Function() onTokenExpiring;
  final void Function() onFailed;
}

// One call's microphone, camera and speaker. An interface so tests can
// stand in for Agora, whose plugin only runs on a phone.
abstract class CallMedia {
  // Joins with the microphone on. Throws CallStartError.
  Future<void> start(CallCredential credential);
  Future<void> setMuted(bool muted);
  // Throws CallStartError(camera) when the camera is refused; the call
  // carries on with sound.
  Future<void> setCameraOn(bool on);
  Future<void> setSpeakerOn(bool on);
  Future<void> switchCamera();
  // Where the pictures are drawn. Only meaningful while the camera is on
  // (local) or the other side's is (remote).
  Widget localView();
  Widget remoteView();
  // Safe to call twice, and on a call that never started.
  Future<void> stop();
}

typedef CallMediaFactory = CallMedia Function(CallMediaCallbacks callbacks);

// A call over Agora RTC (the web's lib/realtime/agora-rtc.ts), on the
// same Agora project as Signaling. No Agora type leaves this file.
//
// The backend decides the channel, the uid and the token; whether a call
// may happen at all is never decided here.
class AgoraCallMedia implements CallMedia {
  AgoraCallMedia(this._callbacks);

  static const _joinTimeout = Duration(seconds: 20);

  final CallMediaCallbacks _callbacks;
  RtcEngine? _engine;
  String? _channel;
  int? _remoteUid;
  bool _cameraOn = false;
  VideoViewController? _localController;
  VideoViewController? _remoteController;

  @override
  Future<void> start(CallCredential credential) async {
    if (_engine != null) return;
    // Android asks at runtime; Agora never does it by itself.
    if (!await Permission.microphone.request().isGranted) {
      throw const CallStartError(CallFailure.microphone);
    }
    final engine = createAgoraRtcEngine();
    final joined = Completer<void>();
    try {
      await engine.initialize(
        RtcEngineContext(
          appId: credential.appId,
          channelProfile: ChannelProfileType.channelProfileCommunication,
        ),
      );
      engine.registerEventHandler(
        RtcEngineEventHandler(
          onJoinChannelSuccess: (_, _) {
            if (!joined.isCompleted) joined.complete();
          },
          onUserJoined: (_, uid, _) {
            _remoteUid = uid;
            _remoteController = null;
            _callbacks.onRemotePresent(true);
          },
          onUserOffline: (_, uid, _) {
            if (uid != _remoteUid) return;
            _remoteUid = null;
            _remoteController = null;
            _callbacks.onRemoteVideo(false);
            _callbacks.onRemotePresent(false);
          },
          onRemoteVideoStateChanged: (_, uid, state, _, _) {
            switch (state) {
              case RemoteVideoState.remoteVideoStateStarting:
              case RemoteVideoState.remoteVideoStateDecoding:
                if (_remoteUid != uid) {
                  _remoteUid = uid;
                  _remoteController = null;
                }
                _callbacks.onRemoteVideo(true);
              case RemoteVideoState.remoteVideoStateStopped:
              case RemoteVideoState.remoteVideoStateFailed:
                _callbacks.onRemoteVideo(false);
              case RemoteVideoState.remoteVideoStateFrozen:
                break;
            }
          },
          onTokenPrivilegeWillExpire: (_, _) {
            unawaited(
              _callbacks.onTokenExpiring().then((token) {
                if (token != null) return _engine?.renewToken(token);
              }),
            );
          },
          onError: (code, message) => debugPrint('call media: $code $message'),
          onConnectionStateChanged: (_, state, _) {
            if (state != ConnectionStateType.connectionStateFailed) return;
            if (!joined.isCompleted) {
              joined.completeError(
                const CallStartError(CallFailure.connection),
              );
            } else {
              _callbacks.onFailed();
            }
          },
        ),
      );
      // Video is on so the other side's camera can be shown; our own
      // capture stays off until the camera button says otherwise.
      await engine.enableVideo();
      await engine.enableLocalVideo(false);
      await engine.joinChannel(
        token: credential.token,
        channelId: credential.roomId,
        uid: credential.uid,
        options: const ChannelMediaOptions(
          clientRoleType: ClientRoleType.clientRoleBroadcaster,
          channelProfile: ChannelProfileType.channelProfileCommunication,
          publishMicrophoneTrack: true,
          publishCameraTrack: false,
          autoSubscribeAudio: true,
          autoSubscribeVideo: true,
        ),
      );
      _engine = engine;
      _channel = credential.roomId;
      await joined.future.timeout(_joinTimeout);
    } catch (error) {
      debugPrint('call media: start failed: $error');
      _engine = engine;
      await stop();
      if (error is CallStartError) rethrow;
      throw const CallStartError(CallFailure.connection);
    }
  }

  @override
  Future<void> setMuted(bool muted) async =>
      _engine?.muteLocalAudioStream(muted);

  @override
  Future<void> setCameraOn(bool on) async {
    final engine = _engine;
    if (engine == null || on == _cameraOn) return;
    if (!on) {
      _cameraOn = false;
      await engine.updateChannelMediaOptions(
        const ChannelMediaOptions(publishCameraTrack: false),
      );
      await engine.stopPreview();
      await engine.enableLocalVideo(false);
      return;
    }
    if (!await Permission.camera.request().isGranted) {
      throw const CallStartError(CallFailure.camera);
    }
    try {
      await engine.enableLocalVideo(true);
      await engine.startPreview();
      await engine.updateChannelMediaOptions(
        const ChannelMediaOptions(publishCameraTrack: true),
      );
      _cameraOn = true;
    } catch (_) {
      throw const CallStartError(CallFailure.camera);
    }
  }

  @override
  Future<void> setSpeakerOn(bool on) async =>
      _engine?.setEnableSpeakerphone(on);

  @override
  Future<void> switchCamera() async => _engine?.switchCamera();

  @override
  Widget localView() {
    final engine = _engine;
    if (engine == null) return const SizedBox.shrink();
    return AgoraVideoView(
      controller: _localController ??= VideoViewController(
        rtcEngine: engine,
        canvas: const VideoCanvas(uid: 0),
      ),
    );
  }

  @override
  Widget remoteView() {
    final engine = _engine;
    final uid = _remoteUid;
    final channel = _channel;
    if (engine == null || uid == null || channel == null) {
      return const SizedBox.shrink();
    }
    return AgoraVideoView(
      controller: _remoteController ??= VideoViewController.remote(
        rtcEngine: engine,
        canvas: VideoCanvas(uid: uid),
        connection: RtcConnection(channelId: channel),
      ),
    );
  }

  @override
  Future<void> stop() async {
    final engine = _engine;
    _engine = null;
    _channel = null;
    _remoteUid = null;
    _cameraOn = false;
    _localController = null;
    _remoteController = null;
    if (engine == null) return;
    try {
      await engine.leaveChannel();
      await engine.release();
    } catch (_) {
      // Leaving a channel that is already gone is not worth showing: the
      // call is over either way.
    }
  }
}
