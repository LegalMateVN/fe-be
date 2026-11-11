// Hùng: fake backend responses and JSON builders for messages and calls (steps 6-7).
//
// Shared helpers (FakeBackend, userJson, lawyerJson...) stay in fakes.dart;
// each workstream keeps its own here so two branches never edit the same
// file (mobile-app.md §11.2). Import this file next to fakes.dart.
library;

import 'dart:typed_data';

import 'package:legalmate/services/device_input_service.dart';

import 'fakes.dart';

export 'fakes.dart';

const conversationSlug = '7b0c6a52-5d0f-4d7c-9b7e-0c9a3a1b2c3d';

Map<String, dynamic> partyJson({
  String? name = 'Luật sư Trần B',
  bool isDeleted = false,
  bool isActive = true,
}) => {
  'name': name,
  'avatarUrl': null,
  'isDeleted': isDeleted,
  'isActive': isActive,
};

Map<String, dynamic> threadJson({
  String slug = conversationSlug,
  String? name = 'Luật sư Trần B',
  String? last = 'Chào anh',
  bool mine = false,
  int unread = 0,
  String createdAt = '2026-11-10T08:30:00.000Z',
}) => {
  'conversationSlug': slug,
  'otherParty': partyJson(name: name),
  'lastMessage': last == null
      ? null
      : {'content': last, 'mine': mine, 'createdAt': createdAt},
  'unreadCount': unread,
};

Map<String, dynamic> roomJson({
  String slug = conversationSlug,
  bool canSend = true,
  String? blockedReason,
  bool consultation = true,
  bool hasStarted = true,
  int unread = 0,
  Map<String, dynamic>? party,
}) => {
  'conversationSlug': slug,
  'otherParty': party ?? partyJson(),
  'activeConsultation': consultation
      ? {
          'slug': 'consult-1',
          'serviceName': 'Tư vấn hợp đồng',
          'startAt': '2026-11-10T08:00:00.000Z',
          'endAt': '2026-11-10T09:00:00.000Z',
          'hasStarted': hasStarted,
        }
      : null,
  'canSend': canSend,
  'blockedReason': blockedReason,
  'roomOpensBeforeMinutes': 15,
  'unreadCount': unread,
  'canCall': false,
  'callBlockedReason': 'not_a_call_service',
  'activeCall': null,
};

Map<String, dynamic> messageJson(
  String id, {
  String content = 'Xin chào',
  bool mine = false,
  String type = 'text',
  List<Map<String, dynamic>>? attachments,
  String createdAt = '2026-11-10T08:30:00.000Z',
}) => {
  'id': id,
  'conversationSlug': conversationSlug,
  'consultationSlug': 'consult-1',
  'type': type,
  'content': content,
  'attachments': attachments,
  'mine': mine,
  'readAt': null,
  'createdAt': createdAt,
};

Map<String, dynamic> attachmentJson({
  String fileName = 'hop-dong.pdf',
  String mimeType = 'application/pdf',
  int size = 204800,
}) => {
  'fileName': fileName,
  'mimeType': mimeType,
  'size': size,
  'url': 'http://localhost:23000/conversations/attachments/raw-file?token=t',
};

// GET /conversations/:slug/messages, newest first as the API answers.
FakeResponse messagePage(
  List<Map<String, dynamic>> newestFirst, {
  String? nextBefore,
}) => FakeResponse.ok({'messages': newestFirst, 'nextBefore': nextBefore});

// The endpoints one room needs: the room, a page, open, unread count.
void stubRoom(
  FakeBackend backend, {
  Map<String, dynamic>? room,
  List<Map<String, dynamic>> messages = const [],
}) {
  final path = '/conversations/$conversationSlug';
  backend
    ..on('GET $path', (_) => FakeResponse.ok(room ?? roomJson()))
    ..on('GET $path/messages', (_) => messagePage(messages))
    ..on('POST $path/open', (_) => const FakeResponse(204))
    ..on(
      'GET /conversations/unread-count',
      (_) => FakeResponse.ok({'count': 0}),
    );
}

// Hands out files without a picker; records which extensions were asked.
class FakeMessagePicker implements AttachmentPicker {
  FakeMessagePicker({this.documents = const [], this.images = const []});

  final List<PickedFile> documents;
  final List<PickedFile> images;
  List<String>? askedExtensions;

  @override
  Future<List<PickedFile>> pickDocuments({
    List<String> extensions = assistantDocumentExtensions,
  }) async {
    askedExtensions = extensions;
    return documents;
  }

  @override
  Future<List<PickedFile>> pickImages() async => images;

  @override
  Future<PickedFile?> takePhoto() async => null;
}

PickedFile pickedFile(String name, [int size = 4]) =>
    (name: name, bytes: Uint8List(size));
