import 'dart:typed_data';

import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/chat.dart';
import '../services/core/api_exception.dart';
import '../services/device_input_service.dart';
import '../services/voice_clip_service.dart';
import 'assistant_state.dart';

// The backend's MAX_ATTACHMENTS_PER_MESSAGE and the web composer's word
// limit.
const maxAttachments = 5;
const maxQuestionWords = 2000;

// The types POST /chats/attachments takes.
const attachmentMimeTypes = {
  'pdf': 'application/pdf',
  'docx':
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'txt': 'text/plain',
  'jpg': 'image/jpeg',
  'jpeg': 'image/jpeg',
  'png': 'image/png',
  'webp': 'image/webp',
  'gif': 'image/gif',
};

String? mimeTypeFor(String fileName) =>
    attachmentMimeTypes[fileName.split('.').last.toLowerCase()];

enum AttachmentStatus { uploading, ready, failed }

// A file being attached in the composer: uploaded (and read) right away,
// as on the web, so sending only refers to it.
class ComposerAttachment {
  const ComposerAttachment({
    required this.localId,
    required this.fileName,
    required this.mimeType,
    required this.bytes,
    this.status = AttachmentStatus.uploading,
    this.progress = 0,
    this.uploaded,
    this.readError,
    this.error,
  });

  final String localId;
  final String fileName;
  final String mimeType;
  // Kept to show an image thumbnail and to retry.
  final Uint8List bytes;
  final AttachmentStatus status;
  final double progress;
  final ChatAttachment? uploaded;
  // Uploaded but not readable (still sent).
  final String? readError;
  // The upload failed (type, size, network).
  final String? error;

  bool get isImage => mimeType.startsWith('image/');

  ComposerAttachment copyWith({
    AttachmentStatus? status,
    double? progress,
    ChatAttachment? uploaded,
    String? readError,
    String? Function()? error,
  }) => ComposerAttachment(
    localId: localId,
    fileName: fileName,
    mimeType: mimeType,
    bytes: bytes,
    status: status ?? this.status,
    progress: progress ?? this.progress,
    uploaded: uploaded ?? this.uploaded,
    readError: readError ?? this.readError,
    error: error != null ? error() : this.error,
  );
}

final composerProvider =
    NotifierProvider<ComposerController, List<ComposerAttachment>>(
      ComposerController.new,
    );

class ComposerController extends Notifier<List<ComposerAttachment>> {
  final _uploads = <String, CancelToken>{};
  var _ids = 0;

  @override
  List<ComposerAttachment> build() {
    ref.onDispose(() {
      for (final token in _uploads.values) {
        token.cancel();
      }
    });
    return const [];
  }

  bool get uploading =>
      state.any((a) => a.status == AttachmentStatus.uploading);

  List<ChatAttachment> get ready => [
    for (final a in state)
      if (a.status == AttachmentStatus.ready) a.uploaded!,
  ];

  // Adds what fits under the limit; returns how many were left out.
  int add(List<({String name, Uint8List bytes})> files) {
    final room = maxAttachments - state.length;
    final taken = files.take(room < 0 ? 0 : room).toList();
    for (final file in taken) {
      final attachment = ComposerAttachment(
        localId: 'a${_ids++}',
        fileName: file.name,
        mimeType: mimeTypeFor(file.name) ?? 'application/octet-stream',
        bytes: file.bytes,
      );
      state = [...state, attachment];
      _upload(attachment);
    }
    return files.length - taken.length;
  }

  void retry(String localId) {
    final attachment = state.where((a) => a.localId == localId).firstOrNull;
    if (attachment == null) return;
    _update(
      localId,
      (a) => a.copyWith(
        status: AttachmentStatus.uploading,
        progress: 0,
        error: () => null,
      ),
    );
    _upload(attachment);
  }

  void remove(String localId) {
    _uploads.remove(localId)?.cancel();
    state = [
      for (final a in state)
        if (a.localId != localId) a,
    ];
  }

  // After sending: the attachments now belong to the question.
  void clear() {
    for (final token in _uploads.values) {
      token.cancel();
    }
    _uploads.clear();
    state = const [];
  }

  Future<void> _upload(ComposerAttachment attachment) async {
    final token = _uploads[attachment.localId] = CancelToken();
    try {
      final result = await ref
          .read(chatServiceProvider)
          .uploadAttachment(
            bytes: attachment.bytes,
            fileName: attachment.fileName,
            mimeType: attachment.mimeType,
            cancelToken: token,
            onProgress: (p) =>
                _update(attachment.localId, (a) => a.copyWith(progress: p)),
          );
      _update(
        attachment.localId,
        (a) => a.copyWith(
          status: AttachmentStatus.ready,
          progress: 1,
          uploaded: result.attachment,
          readError: result.readError,
        ),
      );
    } on ApiException catch (error) {
      if (token.isCancelled) return;
      _update(
        attachment.localId,
        (a) => a.copyWith(
          status: AttachmentStatus.failed,
          error: () => error.message ?? '',
        ),
      );
    } finally {
      if (identical(_uploads[attachment.localId], token)) {
        _uploads.remove(attachment.localId);
      }
    }
  }

  void _update(String id, ComposerAttachment Function(ComposerAttachment) f) {
    state = [for (final a in state) a.localId == id ? f(a) : a];
  }
}

int wordCount(String text) {
  final trimmed = text.trim();
  return trimmed.isEmpty ? 0 : trimmed.split(RegExp(r'\s+')).length;
}

// Cuts `text` to at most `maxWords` words, keeping its spacing.
String truncateToWords(String text, int maxWords) {
  final tokens = RegExp(r'\S+\s*').allMatches(text).toList();
  if (tokens.length <= maxWords) return text;
  return tokens.take(maxWords).map((m) => m[0]).join().trimRight();
}

final attachmentPickerProvider = Provider<AttachmentPicker>(
  (ref) => DeviceAttachmentPicker(),
);

final voiceInputProvider = Provider<VoiceInput>((ref) => DeviceVoiceInput());

final voiceRecorderProvider = Provider<VoiceRecorder>(
  (ref) => DeviceVoiceRecorder(),
);

// A fresh player per voice bubble.
final clipPlayerFactoryProvider = Provider<ClipPlayer Function()>(
  (ref) => DeviceClipPlayer.new,
);
