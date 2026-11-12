import 'package:flutter_ringtone_player/flutter_ringtone_player.dart';

// The sound of an incoming call while the app is open. The phone's own
// ringtone, looping until the call is answered, refused or gives up,
// rather than the web's two beeps: a phone is often in a pocket.
abstract class CallRingtone {
  Future<void> play();
  Future<void> stop();
}

class SystemCallRingtone implements CallRingtone {
  final _player = FlutterRingtonePlayer();

  // A refused or missing sound is ignored: the card on screen is the real
  // alert.
  @override
  Future<void> play() async {
    try {
      await _player.playRingtone(looping: true);
    } catch (_) {}
  }

  @override
  Future<void> stop() async {
    try {
      await _player.stop();
    } catch (_) {}
  }
}
