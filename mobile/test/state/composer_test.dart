import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/composer_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

void main() {
  late FakeBackend backend;
  late ProviderContainer container;

  setUp(() {
    backend = FakeBackend();
    container = testContainer(backend, MemorySessionStore());
  });

  tearDown(() => container.dispose());

  ComposerController controller() => container.read(composerProvider.notifier);
  List<ComposerAttachment> state() => container.read(composerProvider);

  ({String name, Uint8List bytes}) file(String name) =>
      (name: name, bytes: Uint8List.fromList([1, 2, 3]));

  Map<String, dynamic> uploaded(String name, String mime) => {
    'objectKey': 'staging/$name',
    'fileName': name,
    'mimeType': mime,
    'size': 3,
    'extractedText': 'text of $name',
    'isImage': mime.startsWith('image/'),
    'error': null,
  };

  test('uploads each file right away with its type, up to five', () async {
    backend.on('POST /chats/attachments', (request) {
      final form = request.data as dynamic;
      final part = form.files.single.value;
      return FakeResponse.ok(
        uploaded(part.filename as String, '${part.contentType}'),
      );
    });
    container.read(composerProvider);

    final left = controller().add([
      for (var i = 0; i < 6; i++) file(i == 0 ? 'hop-dong.pdf' : 'anh$i.png'),
    ]);
    await pumpEventQueue();

    expect(left, 1);
    expect(state(), hasLength(5));
    expect(state().every((a) => a.status == AttachmentStatus.ready), isTrue);
    expect(controller().ready.first.mimeType, 'application/pdf');
    expect(controller().ready.first.extractedText, 'text of hop-dong.pdf');
    expect(controller().ready[1].mimeType, 'image/png');
    expect(backend.requestsTo('POST /chats/attachments'), hasLength(5));
  });

  test('a refused upload can be retried or removed', () async {
    var fail = true;
    backend.on(
      'POST /chats/attachments',
      (_) => fail
          ? FakeResponse.error(400, 'Tệp vượt quá 10MB')
          : FakeResponse.ok(uploaded('a.pdf', 'application/pdf')),
    );
    container.read(composerProvider);
    controller().add([file('a.pdf')]);
    await pumpEventQueue();

    expect(state().single.status, AttachmentStatus.failed);
    expect(state().single.error, 'Tệp vượt quá 10MB');
    expect(controller().ready, isEmpty);

    fail = false;
    controller().retry(state().single.localId);
    await pumpEventQueue();
    expect(state().single.status, AttachmentStatus.ready);

    controller().remove(state().single.localId);
    expect(state(), isEmpty);
  });
}
