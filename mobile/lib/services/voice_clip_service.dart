import 'dart:async';
import 'dart:io';

import 'package:audioplayers/audioplayers.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

// Voice messages in the consultation chat (phase2-data-model.md §3.2):
// recording one, and playing one back. Interfaces so tests can stand in for
// the microphone and the speaker.

// Mirrors MAX_VOICE_DURATION_MS on the backend.
const maxVoiceDuration = Duration(minutes: 5);

enum RecorderError { permissionDenied, failed }

typedef RecordedClip = ({List<int> bytes, Duration duration});

abstract interface class VoiceRecorder {
  // Null when it started; otherwise why not.
  Future<RecorderError?> start();
  // The clip, or null when nothing was caught.
  Future<RecordedClip?> stop();
  Future<void> cancel();
}

// AAC in an M4A container: what both phones record natively, and what
// every browser and both phones play back.
class DeviceVoiceRecorder implements VoiceRecorder {
  AudioRecorder? _recorder;
  DateTime? _startedAt;

  @override
  Future<RecorderError?> start() async {
    final recorder = _recorder ??= AudioRecorder();
    try {
      if (!await recorder.hasPermission()) {
        return RecorderError.permissionDenied;
      }
      final dir = await getTemporaryDirectory();
      final path =
          '${dir.path}/voice-${DateTime.now().millisecondsSinceEpoch}.m4a';
      await recorder.start(
        const RecordConfig(encoder: AudioEncoder.aacLc, numChannels: 1),
        path: path,
      );
      _startedAt = DateTime.now();
      return null;
    } on Object {
      return RecorderError.failed;
    }
  }

  @override
  Future<RecordedClip?> stop() async {
    final recorder = _recorder;
    final startedAt = _startedAt;
    if (recorder == null || startedAt == null) return null;
    _startedAt = null;
    final path = await recorder.stop();
    if (path == null) return null;
    final file = File(path);
    final bytes = await file.readAsBytes();
    unawaited(file.delete().catchError((Object _) => file));
    if (bytes.isEmpty) return null;
    return (bytes: bytes, duration: DateTime.now().difference(startedAt));
  }

  @override
  Future<void> cancel() async {
    _startedAt = null;
    await _recorder?.cancel();
  }
}

// Plays one clip at a time from its URL.
abstract interface class ClipPlayer {
  Stream<Duration> get position;
  Stream<bool> get playing;
  // Played to the end.
  Stream<void> get completed;
  Future<void> play(String url);
  Future<void> pause();
  Future<void> dispose();
}

class DeviceClipPlayer implements ClipPlayer {
  final _player = AudioPlayer();

  @override
  Stream<Duration> get position => _player.onPositionChanged;

  @override
  Stream<bool> get playing =>
      _player.onPlayerStateChanged.map((state) => state == PlayerState.playing);

  @override
  Stream<void> get completed => _player.onPlayerComplete;

  @override
  Future<void> play(String url) async {
    if (_player.state == PlayerState.paused) {
      await _player.resume();
    } else {
      await _player.play(UrlSource(url));
    }
  }

  @override
  Future<void> pause() => _player.pause();

  @override
  Future<void> dispose() => _player.dispose();
}
