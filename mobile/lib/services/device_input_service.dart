import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:image_picker/image_picker.dart';
import 'package:speech_to_text/speech_recognition_result.dart';
import 'package:speech_to_text/speech_to_text.dart';

typedef PickedFile = ({String name, Uint8List bytes});

// What the composer takes from the phone: documents, gallery images, a
// photo. An interface so tests can hand in files without a picker.
abstract interface class AttachmentPicker {
  // `extensions`: what may be picked (the assistant's PDF, DOCX and TXT
  // unless given).
  Future<List<PickedFile>> pickDocuments({
    List<String> extensions = assistantDocumentExtensions,
  });
  Future<List<PickedFile>> pickImages();
  Future<PickedFile?> takePhoto();
}

// What POST /chats/attachments accepts (no legacy .doc).
const assistantDocumentExtensions = ['pdf', 'docx', 'txt'];

class DeviceAttachmentPicker implements AttachmentPicker {
  final _images = ImagePicker();

  @override
  Future<List<PickedFile>> pickDocuments({
    List<String> extensions = assistantDocumentExtensions,
  }) async {
    final files = await FilePicker.pickFiles(
      type: FileType.custom,
      allowedExtensions: extensions,
    );
    return [
      for (final file in files)
        (name: file.name, bytes: await file.readAsBytes()),
    ];
  }

  @override
  Future<List<PickedFile>> pickImages() async {
    final images = await _images.pickMultiImage(imageQuality: 85);
    return [
      for (final image in images)
        (name: image.name, bytes: await image.readAsBytes()),
    ];
  }

  @override
  Future<PickedFile?> takePhoto() async {
    final photo = await _images.pickImage(
      source: ImageSource.camera,
      imageQuality: 85,
    );
    if (photo == null) return null;
    return (name: photo.name, bytes: await photo.readAsBytes());
  }
}

enum VoiceError { unavailable, permissionDenied, failed }

// Speech to text for the composer's microphone, as the web's Web Speech
// input: continuous, partial results, in the app's language.
abstract interface class VoiceInput {
  // False with `error` set when the phone can't listen.
  Future<VoiceError?> start({
    required String languageCode,
    required void Function(String text) onText,
    required void Function() onStopped,
  });
  Future<void> stop();
}

class DeviceVoiceInput implements VoiceInput {
  final _speech = SpeechToText();
  bool _ready = false;
  VoiceError? _initError;

  @override
  Future<VoiceError?> start({
    required String languageCode,
    required void Function(String text) onText,
    required void Function() onStopped,
  }) async {
    if (!_ready) {
      _ready = await _speech.initialize(
        onError: (error) {
          if (error.errorMsg.contains('permission')) {
            _initError = VoiceError.permissionDenied;
          }
          onStopped();
        },
        onStatus: (status) {
          if (status == SpeechToText.doneStatus ||
              status == SpeechToText.notListeningStatus) {
            onStopped();
          }
        },
      );
      if (!_ready) return _initError ?? VoiceError.unavailable;
    }
    try {
      await _speech.listen(
        onResult: (SpeechRecognitionResult result) =>
            onText(result.recognizedWords),
        listenOptions: SpeechListenOptions(
          localeId: languageCode == 'en' ? 'en_US' : 'vi_VN',
          partialResults: true,
          listenMode: ListenMode.dictation,
        ),
      );
      return null;
    } on Object {
      return VoiceError.failed;
    }
  }

  @override
  Future<void> stop() => _speech.stop();
}
