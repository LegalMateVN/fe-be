import 'dart:async';
import 'dart:io';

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

// Where the sound of the call comes out.
enum CallAudioRoute {
  // The receiver at the top of the phone, held to the ear.
  earpiece,
  // The phone's loudspeaker.
  speaker,
  // A wired headset (or another wired output).
  headset,
  // A Bluetooth headset or speaker, AirPods, AirPlay.
  bluetooth;

  // Anything that is not the phone itself.
  bool get external => this == headset || this == bluetooth;
}

// How our own connection is doing, for the "weak connection" and
// "reconnecting" notices.
enum CallLink { good, weak, reconnecting }

// What the media layer reports back (the web's VoiceCallCallbacks).
class CallMediaCallbacks {
  const CallMediaCallbacks({
    required this.onRemotePresent,
    required this.onRemoteVideo,
    required this.onRemoteMuted,
    required this.onVideoShape,
    required this.onAudioRoute,
    required this.onLink,
    required this.onTokenExpiring,
    required this.onFailed,
  });

  // The other side joined the channel, or left it.
  final void Function(bool present) onRemotePresent;
  // The other side turned their camera on or off.
  final void Function(bool present) onRemoteVideo;
  // The other side turned their microphone off or on.
  final void Function(bool muted) onRemoteMuted;
  // The shape of a picture (width / height, as it is shown) became known
  // or changed: ours (`local`) or the other side's. A web camera is wide,
  // a phone held upright is tall.
  final void Function({required bool local, required double aspect})
  onVideoShape;
  // The sound moved: to the ear, the loudspeaker, a headset...
  final void Function(CallAudioRoute route) onAudioRoute;
  final void Function(CallLink link) onLink;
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
  // The app left the screen or came back. On iPhone the other side's
  // picture goes on in the system's floating window meanwhile.
  Future<void> setBackground(bool background);
  // Where the pictures are drawn. Only meaningful while the camera is on
  // (local) or the other side's is (remote). Every call gives a picture of
  // its own, so the same stream can be shown in two places at once (the
  // call screen and the small window while one replaces the other, a
  // picture and its blurred `backdrop`).
  Widget localView();
  Widget remoteView({bool backdrop = false});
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
  int? _localUid;
  int? _remoteUid;
  bool _remoteVideoOn = false;
  double? _remoteAspect;
  bool _cameraOn = false;
  // The system's picture-in-picture window (iOS), set up while the other
  // side's camera is on.
  AgoraPipController? _pip;
  bool _pipAutoEnter = false;
  bool _pipReady = false;
  bool _reconnecting = false;
  CallLink _link = CallLink.good;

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
            _callbacks.onRemotePresent(true);
          },
          onUserOffline: (_, uid, _) {
            if (uid != _remoteUid) return;
            _remoteUid = null;
            _remoteVideoOn = false;
            unawaited(_syncPip());
            _callbacks.onRemoteVideo(false);
            _callbacks.onRemoteMuted(false);
            _callbacks.onRemotePresent(false);
          },
          onRemoteAudioStateChanged: (_, uid, _, reason, _) {
            switch (reason) {
              case RemoteAudioStateReason.remoteAudioReasonRemoteMuted:
                _callbacks.onRemoteMuted(true);
              case RemoteAudioStateReason.remoteAudioReasonRemoteUnmuted:
                _callbacks.onRemoteMuted(false);
              default:
                break;
            }
          },
          onVideoSizeChanged: (_, _, uid, width, height, rotation) {
            if (width <= 0 || height <= 0) return;
            debugPrint(
              'call media: ${uid == 0 ? 'our' : 'their'} video '
              '${width}x$height, rotation $rotation',
            );
            // A frame sent sideways is shown turned: its shape is the
            // other way round. (iOS always reports 0, already turned.)
            final turned = rotation % 180 != 0;
            final aspect = turned ? height / width : width / height;
            if (uid != 0) {
              _remoteAspect = aspect;
              unawaited(_syncPip());
            }
            _callbacks.onVideoShape(local: uid == 0, aspect: aspect);
          },
          onAudioRoutingChanged: (routing) {
            final route = _routeFor(routing);
            if (route != null) _callbacks.onAudioRoute(route);
          },
          onNetworkQuality: (_, uid, tx, rx) {
            // uid 0 is ourselves: the other side's link is theirs to show.
            if (uid != 0 || _reconnecting) return;
            _setLink(_weak(tx) || _weak(rx) ? CallLink.weak : CallLink.good);
          },
          onRemoteVideoStateChanged: (_, uid, state, _, _) {
            switch (state) {
              case RemoteVideoState.remoteVideoStateStarting:
              case RemoteVideoState.remoteVideoStateDecoding:
                if (_remoteUid != uid) {
                  _remoteUid = uid;
                }
                if (!_remoteVideoOn) {
                  _remoteVideoOn = true;
                  unawaited(_syncPip());
                }
                _callbacks.onRemoteVideo(true);
              case RemoteVideoState.remoteVideoStateStopped:
              case RemoteVideoState.remoteVideoStateFailed:
                if (_remoteVideoOn) {
                  _remoteVideoOn = false;
                  unawaited(_syncPip());
                }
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
            _reconnecting =
                state == ConnectionStateType.connectionStateReconnecting;
            if (_reconnecting) {
              _setLink(CallLink.reconnecting);
            } else if (state == ConnectionStateType.connectionStateConnected) {
              _setLink(CallLink.good);
            }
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
      _localUid = credential.uid;
      await joined.future.timeout(_joinTimeout);
      await _preparePip(engine);
    } catch (error) {
      debugPrint('call media: start failed: $error');
      _engine = engine;
      await stop();
      if (error is CallStartError) rethrow;
      throw const CallStartError(CallFailure.connection);
    }
  }

  Future<void> _preparePip(RtcEngine engine) async {
    if (!Platform.isIOS) return;
    try {
      final pip = engine.createPipController();
      if (!await pip.pipIsSupported()) return;
      _pipAutoEnter = await pip.pipIsAutoEnterSupported();
      _pip = pip;
      await _syncPip();
    } catch (error) {
      debugPrint('call media: no picture-in-picture: $error');
    }
  }

  // The floating window shows the other side's picture, at its shape, for
  // as long as there is one; without it the call carries on in the
  // background as sound.
  Future<void> _syncPip() async {
    final pip = _pip;
    if (pip == null) return;
    final uid = _remoteUid;
    final channel = _channel;
    try {
      if (!_remoteVideoOn || uid == null || channel == null) {
        if (_pipReady) {
          _pipReady = false;
          await pip.pipDispose();
        }
        return;
      }
      final aspect = (_remoteAspect ?? 3 / 4).clamp(9 / 16, 16 / 9);
      const long = 720;
      _pipReady = await pip.pipSetup(
        AgoraPipOptions(
          autoEnterEnabled: _pipAutoEnter,
          sourceContentView: 0,
          contentView: 0,
          videoStreams: [
            AgoraPipVideoStream(
              connection: RtcConnection(
                channelId: channel,
                localUid: _localUid,
              ),
              canvas: VideoCanvas(
                uid: uid,
                sourceType: VideoSourceType.videoSourceRemote,
                setupMode: VideoViewSetupMode.videoViewSetupAdd,
                renderMode: RenderModeType.renderModeHidden,
              ),
            ),
          ],
          contentViewLayout: const AgoraPipContentViewLayout(
            padding: 0,
            spacing: 0,
            row: 1,
            column: 1,
          ),
          preferredContentWidth: aspect >= 1 ? long : (long * aspect).round(),
          preferredContentHeight: aspect >= 1 ? (long / aspect).round() : long,
          // Only "back to the app" and "close": nothing to play or pause.
          controlStyle: 2,
        ),
      );
    } catch (error) {
      debugPrint('call media: picture-in-picture setup failed: $error');
    }
  }

  @override
  Future<void> setBackground(bool background) async {
    final pip = _pip;
    if (pip == null || !_pipReady) return;
    try {
      if (!background) {
        await pip.pipStop();
      } else if (!_pipAutoEnter) {
        await pip.pipStart();
      }
    } catch (error) {
      debugPrint('call media: picture-in-picture failed: $error');
    }
  }

  void _setLink(CallLink link) {
    if (link == _link) return;
    _link = link;
    _callbacks.onLink(link);
  }

  // Bad and worse; "poor" comes and goes on any mobile network and would
  // make the notice flicker.
  static bool _weak(QualityType quality) =>
      quality == QualityType.qualityBad ||
      quality == QualityType.qualityVbad ||
      quality == QualityType.qualityDown;

  // Agora's AudioRoute, as an int in the callback. Null for "default",
  // which says nothing about where the sound is.
  static CallAudioRoute? _routeFor(int routing) => switch (routing) {
    1 => CallAudioRoute.earpiece,
    3 || 4 => CallAudioRoute.speaker,
    5 || 9 || 10 => CallAudioRoute.bluetooth,
    0 || 2 || 6 || 7 || 8 => CallAudioRoute.headset,
    _ => null,
  };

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
    return _AgoraPicture(engine: engine, uid: 0);
  }

  @override
  Widget remoteView({bool backdrop = false}) {
    final engine = _engine;
    final uid = _remoteUid;
    final channel = _channel;
    if (engine == null || uid == null || channel == null) {
      return const SizedBox.shrink();
    }
    return _AgoraPicture(
      key: ValueKey(uid),
      engine: engine,
      uid: uid,
      channel: channel,
    );
  }

  @override
  Future<void> stop() async {
    final engine = _engine;
    final pip = _pip;
    _pip = null;
    _pipReady = false;
    _remoteVideoOn = false;
    _remoteAspect = null;
    _engine = null;
    _channel = null;
    _remoteUid = null;
    _cameraOn = false;
    _reconnecting = false;
    _link = CallLink.good;
    if (pip != null) {
      try {
        await pip.pipDispose();
        await pip.dispose();
      } catch (_) {
        // Gone with the engine anyway.
      }
    }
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

// One Agora video view with a controller of its own, added beside any
// other view of the same stream ("add" rather than Agora's default
// "replace"). A controller shared between two views was what turned the
// small call window black: the call screen closing removed the view the
// window had just been given.
class _AgoraPicture extends StatefulWidget {
  const _AgoraPicture({
    super.key,
    required this.engine,
    required this.uid,
    this.channel,
  });

  final RtcEngine engine;
  // 0 for our own camera.
  final int uid;
  final String? channel;

  @override
  State<_AgoraPicture> createState() => _AgoraPictureState();
}

class _AgoraPictureState extends State<_AgoraPicture> {
  late final VideoViewController _controller = widget.uid == 0
      ? VideoViewController(
          rtcEngine: widget.engine,
          canvas: const VideoCanvas(
            uid: 0,
            setupMode: VideoViewSetupMode.videoViewSetupAdd,
          ),
        )
      : VideoViewController.remote(
          rtcEngine: widget.engine,
          canvas: VideoCanvas(
            uid: widget.uid,
            setupMode: VideoViewSetupMode.videoViewSetupAdd,
          ),
          connection: RtcConnection(channelId: widget.channel),
        );

  @override
  Widget build(BuildContext context) => AgoraVideoView(controller: _controller);
}
