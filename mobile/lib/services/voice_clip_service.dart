import 'dart:async';
import 'dart:io';

import 'package:audioplayers/audioplayers.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';

import '../utils/waveform.dart';

// Voice messages in the consultation chat (phase2-data-model.md §3.2):
// recording one, and playing one back. Interfaces so tests can stand in for
// the microphone and the speaker.

// Mirrors MAX_VOICE_DURATION_MS on the backend.
const maxVoiceDuration = Duration(minutes: 5);

enum RecorderError { permissionDenied, failed }

// `waveform`: the loudness heard along the way (waveformFromLevels).
typedef RecordedClip = ({
  List<int> bytes,
  Duration duration,
  List<int> waveform,
});

abstract interface class VoiceRecorder {
  // Null when it started; otherwise why not.
  Future<RecorderError?> start();
  // While recording: how loud the microphone hears it now, 0–1, about ten
  // times a second (the composer's live bars).
  Stream<double> get levels;
  // The clip, or null when nothing was caught.
  Future<RecordedClip?> stop();
  Future<void> cancel();
}

// AAC in an M4A container: what both phones record natively, and what
// every browser and both phones play back.
class DeviceVoiceRecorder implements VoiceRecorder {
  AudioRecorder? _recorder;
  DateTime? _startedAt;
  StreamSubscription<Amplitude>? _amplitude;
  final _heard = <double>[];
  final _levels = StreamController<double>.broadcast();

  @override
  Stream<double> get levels => _levels.stream;

  Future<void> _stopListening() async {
    await _amplitude?.cancel();
    _amplitude = null;
  }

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
      _heard.clear();
      await _stopListening();
      _amplitude = recorder
          .onAmplitudeChanged(const Duration(milliseconds: 100))
          .listen((amplitude) {
            final level = levelFromDecibels(amplitude.current);
            _heard.add(level);
            _levels.add(level);
          });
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
    await _stopListening();
    final path = await recorder.stop();
    if (path == null) return null;
    final file = File(path);
    final bytes = await file.readAsBytes();
    unawaited(file.delete().catchError((Object _) => file));
    if (bytes.isEmpty) return null;
    return (
      bytes: bytes,
      duration: DateTime.now().difference(startedAt),
      waveform: waveformFromLevels(_heard),
    );
  }

  @override
  Future<void> cancel() async {
    _startedAt = null;
    await _stopListening();
    _heard.clear();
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
