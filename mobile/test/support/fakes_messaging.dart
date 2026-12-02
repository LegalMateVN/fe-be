// Hùng: fake backend responses and JSON builders for messages and calls (steps 6-7).
//
// Shared helpers (FakeBackend, userJson, lawyerJson...) stay in fakes.dart;
// each workstream keeps its own here so two branches never edit the same
// file (mobile-app.md §11.2). Import this file next to fakes.dart.
library;

import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter/widgets.dart';
import 'package:legalmate/models/call.dart';
import 'package:legalmate/models/conversation.dart';
import 'package:legalmate/services/call_device.dart';
import 'package:legalmate/services/call_media.dart';
import 'package:legalmate/services/call_ringtone.dart';
import 'package:legalmate/models/push.dart';
import 'package:legalmate/services/push_messaging.dart';
import 'package:legalmate/services/push_notifier.dart';
import 'package:legalmate/services/device_input_service.dart';
import 'package:legalmate/services/realtime_signaling.dart';
import 'package:legalmate/services/voice_clip_service.dart';
import 'package:legalmate/utils/format.dart';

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

// GET /conversations/threads the way the backend answers it: `q` matched
// against the other side's name with accents and case aside, `limit`
// threads after `cursor` (here simply the index to start at), and a
// nextCursor while more are left. `threads` are in the order the server
// sorts them. Reads the list on every call, so a test can change it.
void stubThreads(
  FakeBackend backend,
  List<Map<String, dynamic>> Function() threads,
) {
  backend.on('GET /conversations/threads', (request) {
    final query = request.queryParameters;
    final needle = stripDiacritics((query['q'] as String? ?? '').toLowerCase());
    final matching = [
      for (final thread in threads())
        if (needle.isEmpty ||
            stripDiacritics(
              ((thread['otherParty'] as Map)['name'] as String? ?? '')
                  .toLowerCase(),
            ).contains(needle))
          thread,
    ];
    final start = int.parse(query['cursor'] as String? ?? '0');
    final limit = query['limit'] as int? ?? 20;
    final end = (start + limit).clamp(0, matching.length);
    return FakeResponse.ok({
      'threads': matching.sublist(start, end),
      'nextCursor': end < matching.length ? '$end' : null,
    });
  });
}

Map<String, dynamic> roomJson({
  String slug = conversationSlug,
  bool canSend = true,
  String? blockedReason,
  bool consultation = true,
  bool hasStarted = true,
  int unread = 0,
  Map<String, dynamic>? party,
  bool canCall = false,
  String? callBlockedReason = 'not_a_call_service',
  Map<String, dynamic>? activeCall,
  DateTime? endAt,
  DateTime? closesAt,
  Map<String, dynamic>? endedConsultation,
}) => {
  'conversationSlug': slug,
  'otherParty': party ?? partyJson(),
  'activeConsultation': consultation
      ? {
          'slug': 'consult-1',
          'serviceName': 'Tư vấn hợp đồng',
          'startAt': '2026-11-10T08:00:00.000Z',
          'endAt':
              endAt?.toUtc().toIso8601String() ?? '2026-11-10T09:00:00.000Z',
          'closesAt': closesAt?.toUtc().toIso8601String(),
          'hasStarted': hasStarted,
        }
      : null,
  'endedConsultation': endedConsultation,
  'canSend': canSend,
  'blockedReason': blockedReason,
  'roomOpensBeforeMinutes': 15,
  'unreadCount': unread,
  'canCall': canCall,
  'callBlockedReason': canCall ? null : callBlockedReason,
  'activeCall': activeCall,
};

Map<String, dynamic> messageJson(
  String id, {
  String content = 'Xin chào',
  bool mine = false,
  String type = 'text',
  List<Map<String, dynamic>>? attachments,
  String createdAt = '2026-11-10T08:30:00.000Z',
  String? readAt,
  Map<String, dynamic>? replyTo,
  List<Map<String, dynamic>> reactions = const [],
  bool recalled = false,
  String? changedAt,
  Map<String, dynamic>? call,
}) => {
  'id': id,
  'conversationSlug': conversationSlug,
  'consultationSlug': 'consult-1',
  'type': type,
  'content': content,
  'attachments': attachments,
  'mine': mine,
  'readAt': readAt,
  'createdAt': createdAt,
  'replyTo': replyTo,
  'reactions': reactions,
  'recalled': recalled,
  'changedAt': changedAt ?? createdAt,
  'call': call,
};

Map<String, dynamic> attachmentJson({
  String fileName = 'hop-dong.pdf',
  String mimeType = 'application/pdf',
  int size = 204800,
  int? durationMs,
  List<int>? waveform,
}) => {
  'fileName': fileName,
  'mimeType': mimeType,
  'size': size,
  'durationMs': durationMs,
  'waveform': waveform,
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

// Stands in for Agora Signaling (step 6b): records what the controller
// did and lets a test deliver messages and link changes by hand.
class FakeSignaling implements SignalingConnection {
  FakeSignaling(this.fetchToken, this.callbacks);

  final Future<SignalingToken> Function() fetchToken;
  final SignalingCallbacks callbacks;
  SignalingToken? credential;
  bool started = false;
  bool stopped = false;

  @override
  Future<void> start() async {
    credential = await fetchToken();
    started = true;
  }

  @override
  Future<void> stop() async => stopped = true;

  void deliver(String payload) =>
      callbacks.onDirectMessage(payload, credential!.rtmUserId);
}

Map<String, dynamic> signalingTokenJson() => {
  'appId': 'agora-app',
  'rtmUserId': hintMe,
  'token': 'rtm-token',
  'expiresAt': '2027-01-15T09:00:00.000Z',
  // The hints below are judged against this clock, not the test machine's.
  'serverTime': '2027-01-15T08:00:30.000Z',
};

Map<String, dynamic> hintKeyJson() => {
  'keyId': hintKeyId,
  'algorithm': 'RS256',
  'publicKey': hintPublicKey,
};

// Generated with Node's crypto exactly as backend HintSignerService signs:
// a throwaway 2048-bit key, hints for `hintRecipient` issued at
// 1800000000 and expiring 60 s later.
const hintKeyId =
    "61444545794ecf1213ca308f889f1777a6795dcdfa0a34029c2719e221f09f7a";
const hintPublicKey =
    "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAxWdwCU1oG4VhwUmYPQzImFVvjOxM8tUqHxMYBXFkOyMJQQE8tDPNUVmH_nTAmczyhlhgR380BlJB587ct1YZR2pBPTFtA2KUT27oVFYRYZO5L1_l8S_fPjJzeUkXfLFY649aZGmUj8icZ7oqzTicUV6sLakUtir_oxQ8MjrvK1QkWf6dzwmxWUZOicQ7P3GcizVrheIZgfkZPJhTnnoHuPQom-WDPFTKN3u3QDhsOgLjJYSdSv7aGHuqkrcNvg5V9sv_4I8OAMvqk7i5U4ExHAx14qc4LCSJRREHu8F0TAJRiHF1hTqyBtQGldRjrvu7Ci2j4jIc0jz4m7bKtiq34QIDAQAB";
const hintMe =
    "abababababababababababababababababababababababababababababababab";
const hintFirst =
    "{\"keyId\":\"61444545794ecf1213ca308f889f1777a6795dcdfa0a34029c2719e221f09f7a\",\"payload\":\"eyJzY2hlbWFfdmVyc2lvbiI6MSwidHlwZSI6InJlYWx0aW1lLnN5bmNfcmVxdWlyZWQiLCJpc3N1ZWRfYXQiOjE4MDAwMDAwMDAsImV4cGlyZXNfYXQiOjE4MDAwMDAwNjAsImV2ZW50X2lkIjoiMTExMTExMTEtMTExMS00MTExLTgxMTEtMTExMTExMTExMTExIn0\",\"signature\":\"BzbioCuAp5NwUzqlXpoWktPiFNRN80I111r8X53G1EdpvfFN4L6qe01dZ8yLCefEEfTpp7Rcxsgm6bjv_UxSwEWqLL5ajGIVKos8oE6HTLSA5WIsXDpvQXuqd8-B_nEuzqPjT4Td4-Q3KQU-xojDek9hXiEUjIYC13eim_c2b2nGRkdmy6-StPPNnM6oHu7tKV8PlFFX6BTN8wI7yaRhhxDYFewnzJXn4rZf09O4D3Qj-3s-8foQu6GICIBclhdaDtL-HgdgdVXIvnGj7Wk10akZY6gfwUeTjPCUODGGuWpTkSvqv8sLc3rOPPhKPu0Gu3thwsnTL_DNL7zRMQC4NQ\"}";
const hintSecond =
    "{\"keyId\":\"61444545794ecf1213ca308f889f1777a6795dcdfa0a34029c2719e221f09f7a\",\"payload\":\"eyJzY2hlbWFfdmVyc2lvbiI6MSwidHlwZSI6InJlYWx0aW1lLnN5bmNfcmVxdWlyZWQiLCJpc3N1ZWRfYXQiOjE4MDAwMDAwMDAsImV4cGlyZXNfYXQiOjE4MDAwMDAwNjAsImV2ZW50X2lkIjoiMjIyMjIyMjItMjIyMi00MjIyLTgyMjItMjIyMjIyMjIyMjIyIn0\",\"signature\":\"gF7VfIyKQf2ktIAfjjJISpWY47wa0OjBmDyb2eJJwz5WcSpnr84EF1C_qf84_rpkjwcUZCR56Kui51_C35_mS9ZL0axJYxGMIWCJY2vDYgYv6GJUz7sjTWkARuxTAyUpzlS2mDhcgBuc8PbhVxYrUKiRj24ZYPvnf1hR7u3Ito9MkpCGy2os3elYdAvMf9Jvf7uvXnDCVu9cbW7YKDepMFqJOGFeg40AeM1_kS8vwHVlxojFeFNzjPXN2q9MgC_-qKmQlfEOBvgcaOn_9SZolwaUKub4xUeODEW8GIg1Xp7RuKVtmxEdlFBpNi2WEp_IFwpa63ADVM2PezTQb_AxtQ\"}";
const hintWrongType =
    "{\"keyId\":\"61444545794ecf1213ca308f889f1777a6795dcdfa0a34029c2719e221f09f7a\",\"payload\":\"eyJzY2hlbWFfdmVyc2lvbiI6MSwidHlwZSI6ImNoYXQubWVzc2FnZSIsImlzc3VlZF9hdCI6MTgwMDAwMDAwMCwiZXhwaXJlc19hdCI6MTgwMDAwMDA2MCwiZXZlbnRfaWQiOiIzMzMzMzMzMy0zMzMzLTQzMzMtODMzMy0zMzMzMzMzMzMzMzMifQ\",\"signature\":\"kUfP8kry445LugMN0xx4mRbk2Hv7vVmAVpSk1R382nFqa-_O6uzEbafTD_2f9utf-P5_p3MeHOUsi96Mk102ImjcrEn_CCK8ENmeheUlGMCPiiXGWpaSE53kuhm-2Q2rxHyZ07hHscUKFDeYC1LNkJ-q0Zd9jVkG4hfcPMpAHrHnVC5xeWlEYoFPEvipZw79TEH_l0xWoiKI0Z30PGZcNkHBTmHDhn8hwmz6ny1wRIkc_XE_-O-NoP60UY6FcLR4ljcX7Qp8o7KkuoP6pmYUkXemqgu33JMOhT82Jjg6sumNyd75ayKYcnokaZEa_SzeyLb5mTAub9LOujkz2jqkbg\"}";
const hintForSomeoneElse =
    "{\"keyId\":\"61444545794ecf1213ca308f889f1777a6795dcdfa0a34029c2719e221f09f7a\",\"payload\":\"eyJzY2hlbWFfdmVyc2lvbiI6MSwidHlwZSI6InJlYWx0aW1lLnN5bmNfcmVxdWlyZWQiLCJpc3N1ZWRfYXQiOjE4MDAwMDAwMDAsImV4cGlyZXNfYXQiOjE4MDAwMDAwNjAsImV2ZW50X2lkIjoiNDQ0NDQ0NDQtNDQ0NC00NDQ0LTg0NDQtNDQ0NDQ0NDQ0NDQ0In0\",\"signature\":\"YYHkehQ47whO-c7mSUTWifR0aAtFM0iPtOQ96NFy2ZknVyum9XzG9X6bswuAHo1Yqt4t5pTujqa_2m7kuqrRzXaKQr9pgFM5_CL_eKS1lGWt8Jd_3qPUuQHfdmsnzf1o7KYskukcryrc8eFl_RfdSIT2rO3pxIBRvIgCx8RZSxSkEitRLWrKMV6EfrDFEYN4sNEqJls8pCQ8t0Bb0eV5oe4e2mrRScq4ysAfn_fszVr5H7Fxci0t6DnYDl-Tbo4bBlDQVzxligRAxFwkaJ-Z-bfghS6EfCcHje9zoqxf7Erl58dvy5SzxidNHKrqSliU_J-mg9k-UdFAuPj9b4_jJA\"}";

// ---------------------------------------------------------------------------
// Calls (step 7).

// The call a room reports. `ringingFor` is how long ringing has left.
Map<String, dynamic> activeCallJson({
  int callId = 7,
  bool mine = false,
  bool answered = false,
  Duration ringingFor = const Duration(seconds: 40),
}) {
  final now = DateTime.now().toUtc();
  return {
    'callId': callId,
    'startedAt': now.subtract(const Duration(seconds: 5)).toIso8601String(),
    'answeredAt': answered
        ? now.subtract(const Duration(seconds: 3)).toIso8601String()
        : null,
    'mine': mine,
    'ringingUntil': now.add(ringingFor).toIso8601String(),
  };
}

// POST /consultations/:slug/call.
Map<String, dynamic> callCredentialJson({bool mine = true}) => {
  ...activeCallJson(mine: mine, answered: !mine),
  'roomId': 'consultation-call-7',
  'appId': 'agora-app',
  'token': 'rtc-token',
  'uid': 1,
  'expiresAt': '2027-01-15T09:00:00.000Z',
};

// GET /conversations/current-call while somebody rings us.
Map<String, dynamic> currentCallJson({int callId = 7}) => {
  'conversationSlug': conversationSlug,
  'consultationSlug': 'consult-1',
  'serviceName': 'Tư vấn qua điện thoại',
  'otherParty': partyJson(),
  'call': activeCallJson(callId: callId),
};

// Stands in for Agora RTC: records what the controller asked for.
class FakeCallMedia implements CallMedia {
  FakeCallMedia(this.callbacks, {this.failStart, this.refuseCamera = false});

  final CallMediaCallbacks callbacks;
  final CallFailure? failStart;
  final bool refuseCamera;
  CallCredential? credential;
  bool muted = false;
  bool cameraOn = false;
  bool? speakerOn;
  bool stopped = false;
  int switches = 0;

  @override
  Future<void> start(CallCredential credential) async {
    final failure = failStart;
    if (failure != null) throw CallStartError(failure);
    this.credential = credential;
  }

  @override
  Future<void> setMuted(bool muted) async => this.muted = muted;

  @override
  Future<void> setCameraOn(bool on) async {
    if (on && refuseCamera) throw const CallStartError(CallFailure.camera);
    cameraOn = on;
  }

  @override
  Future<void> setSpeakerOn(bool on) async => speakerOn = on;

  @override
  Future<void> switchCamera() async => switches++;

  bool background = false;

  @override
  Future<void> setBackground(bool background) async =>
      this.background = background;

  @override
  Widget localView() => const SizedBox(key: Key('fake.localView'));

  @override
  Widget remoteView({bool backdrop = false}) =>
      SizedBox(key: Key(backdrop ? 'fake.remoteBackdrop' : 'fake.remoteView'));

  @override
  Future<void> stop() async => stopped = true;
}

// Stands in for the phone (screen, proximity sensor, audio outputs).
class FakeCallDevice implements CallDevice {
  FakeCallDevice({this.hasOutputPicker = true, this.externalOutput = false});

  // iOS has the system's list of outputs; Android does not.
  bool hasOutputPicker;
  bool externalOutput;
  bool screenKeptOn = false;
  bool atEar = false;
  bool landscape = false;
  int outputsShown = 0;
  int settingsOpened = 0;

  @override
  Future<void> keepScreenOn(bool on) async => screenKeptOn = on;

  @override
  Future<void> earMode(bool on) async => atEar = on;

  @override
  Future<bool> showAudioOutputs() async {
    if (hasOutputPicker) outputsShown++;
    return hasOutputPicker;
  }

  @override
  Future<bool> hasExternalOutput() async => externalOutput;

  @override
  Future<void> allowLandscape(bool allow) async => landscape = allow;

  @override
  Future<void> openSettings() async => settingsOpened++;

  // Every value asked for, in order.
  final overLockScreen = <bool>[];

  @override
  Future<void> showOverLockScreen(bool on) async => overLockScreen.add(on);
}

class FakeRingtone implements CallRingtone {
  bool playing = false;
  int plays = 0;

  @override
  Future<void> play() async {
    playing = true;
    plays++;
  }

  @override
  Future<void> stop() async => playing = false;
}

// ---------------------------------------------------------------------------
// Push (step 9).

// Stands in for Firebase Messaging: hands out a token and lets a test
// deliver pushes by hand.
class FakePushMessaging implements PushMessaging {
  FakePushMessaging({this.currentToken = 'fcm-token-1', this.permitted = true});

  String? currentToken;
  final bool permitted;
  bool deleted = false;
  Map<String, dynamic>? initial;
  final refreshes = StreamController<String>.broadcast();
  final foreground = StreamController<Map<String, dynamic>>.broadcast();
  final opened = StreamController<Map<String, dynamic>>.broadcast();

  @override
  bool get available => true;

  @override
  Future<bool> requestPermission() async => permitted;

  @override
  Future<String?> token() async => currentToken;

  @override
  Stream<String> get onTokenRefresh => refreshes.stream;

  @override
  Stream<Map<String, dynamic>> get onForeground => foreground.stream;

  @override
  Stream<Map<String, dynamic>> get onOpened => opened.stream;

  @override
  Future<Map<String, dynamic>?> initialMessage() async => initial;

  @override
  Future<void> deleteToken() async => deleted = true;
}

// Stands in for the local notifications plugin: records what was shown and
// lets a test tap a notification.
class FakePushNotifier implements PushNotifier {
  final presented = <PushPayload>[];
  PushTap? onTap;
  ({Map<String, dynamic> data, String? action})? launch;

  @override
  Future<void> init({PushTap? onTap}) async => this.onTap = onTap;

  @override
  Future<void> present(PushPayload payload, PushLocale locale) async =>
      presented.add(payload);

  @override
  Future<({Map<String, dynamic> data, String? action})?> launchTap() async =>
      launch;

  void tap(PushPayload payload, [String? action]) =>
      onTap!(payload.toData(), action);

  final cancelledCalls = <int>[];

  @override
  Future<void> cancelCall(int callId) async => cancelledCalls.add(callId);
}

Map<String, dynamic> notificationPushJson({
  int id = 41,
  String type = 'new_message',
  Map<String, dynamic>? data,
}) => {
  'kind': 'notification',
  'notificationId': '$id',
  'type': type,
  'data': jsonEncode(
    data ??
        {
          'conversationSlug': conversationSlug,
          'consultationSlug': 'consult-1',
          'serviceName': 'Tư vấn hợp đồng',
          'name': 'Luật sư Trần B',
        },
  ),
};

Map<String, dynamic> callPushJson({String event = 'ringing'}) => {
  'kind': 'call',
  'event': event,
  'callId': '7',
  'conversationSlug': conversationSlug,
  'consultationSlug': 'consult-1',
  'name': 'Luật sư Trần B',
  'serviceName': 'Tư vấn qua điện thoại',
  'ringingUntil': DateTime.now()
      .add(const Duration(seconds: 40))
      .toUtc()
      .toIso8601String(),
};

// ---------------------------------------------------------------------------
// Voice messages: a microphone and a speaker that only record what they
// were asked.

class FakeVoiceRecorder implements VoiceRecorder {
  FakeVoiceRecorder({this.error, this.clip});

  RecorderError? error;
  RecordedClip? clip;
  bool recording = false;
  bool cancelled = false;
  final _levels = StreamController<double>.broadcast();

  @override
  Stream<double> get levels => _levels.stream;

  // As the microphone would, while recording.
  void hear(double level) => _levels.add(level);

  @override
  Future<RecorderError?> start() async {
    if (error != null) return error;
    recording = true;
    return null;
  }

  @override
  Future<RecordedClip?> stop() async {
    recording = false;
    return clip ??
        (
          bytes: List<int>.filled(16, 1),
          duration: const Duration(seconds: 3),
          waveform: const [10, 60, 100, 40],
        );
  }

  @override
  Future<void> cancel() async {
    recording = false;
    cancelled = true;
  }
}

// The phone's speech to text: hears `words` once started.
class FakeVoiceInput implements VoiceInput {
  FakeVoiceInput({this.words = ''});

  final String words;
  bool listening = false;

  @override
  Future<VoiceError?> start({
    required String languageCode,
    required void Function(String text) onText,
    required void Function() onStopped,
  }) async {
    listening = true;
    if (words.isNotEmpty) onText(words);
    return null;
  }

  @override
  Future<void> stop() async => listening = false;
}

class FakeClipPlayer implements ClipPlayer {
  final played = <String>[];
  final _playing = StreamController<bool>.broadcast();
  final _position = StreamController<Duration>.broadcast();
  final _completed = StreamController<void>.broadcast();

  @override
  Stream<void> get completed => _completed.stream;

  @override
  Stream<bool> get playing => _playing.stream;

  @override
  Stream<Duration> get position => _position.stream;

  @override
  Future<void> play(String url) async {
    played.add(url);
    _playing.add(true);
  }

  @override
  Future<void> pause() async => _playing.add(false);

  @override
  Future<void> dispose() async {
    await _playing.close();
    await _position.close();
    await _completed.close();
  }
}
