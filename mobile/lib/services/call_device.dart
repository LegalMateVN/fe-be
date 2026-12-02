import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:permission_handler/permission_handler.dart';

// What a call needs from the phone itself, beyond Agora: the screen kept
// on, turned off at the ear, the system's list of audio outputs, and the
// call screen allowed to turn sideways. An interface so tests can stand
// in for the platform.
abstract class CallDevice {
  // The screen stays on for as long as the call screen is open.
  Future<void> keepScreenOn(bool on);
  // The screen goes dark when the phone is held to the ear (a voice call
  // on the earpiece), so a cheek cannot press the buttons.
  Future<void> earMode(bool on);
  // The system's own audio output picker (speaker, AirPods, Bluetooth...).
  // False where the platform has none (Android).
  Future<bool> showAudioOutputs();
  // A wired headset or a Bluetooth output is connected.
  Future<bool> hasExternalOutput();
  // The call screen turns with the phone; the rest of the app is upright.
  Future<void> allowLandscape(bool allow);
  // The app's page in the phone's Settings, to allow the microphone or
  // the camera after refusing them.
  Future<void> openSettings();
  // On a locked phone, the app over the lock screen with the screen
  // turned on, as a phone call is (Android); only while a call rings or
  // its screen is open (widgets/call/lock_screen_call.dart).
  Future<void> showOverLockScreen(bool on);
}

// ios/Runner/AppDelegate.swift (CallDevicePlugin) and
// android/.../CallDeviceChannel.kt. A platform without the channel (a
// widget test) does nothing.
class PlatformCallDevice implements CallDevice {
  static const _channel = MethodChannel('legalmate/call_device');

  Future<T?> _call<T>(String method, [Object? arguments]) async {
    try {
      return await _channel.invokeMethod<T>(method, arguments);
    } on MissingPluginException {
      return null;
    } on PlatformException catch (error) {
      debugPrint('call device: $method failed: ${error.message}');
      return null;
    }
  }

  @override
  Future<void> keepScreenOn(bool on) => _call<void>('keepScreenOn', on);

  @override
  Future<void> earMode(bool on) => _call<void>('earMode', on);

  @override
  Future<bool> showAudioOutputs() async =>
      await _call<bool>('showAudioOutputs') ?? false;

  @override
  Future<bool> hasExternalOutput() async =>
      await _call<bool>('hasExternalOutput') ?? false;

  @override
  Future<void> allowLandscape(bool allow) =>
      SystemChrome.setPreferredOrientations([
        DeviceOrientation.portraitUp,
        if (allow) ...[
          DeviceOrientation.landscapeLeft,
          DeviceOrientation.landscapeRight,
        ],
      ]);

  @override
  Future<void> openSettings() => openAppSettings();

  // iOS has no such thing for an app: CallKit would be the way there.
  @override
  Future<void> showOverLockScreen(bool on) =>
      _call<void>('showOverLockScreen', on);
}
