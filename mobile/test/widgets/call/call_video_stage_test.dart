import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/widgets/call/call_clock.dart';
import 'package:legalmate/widgets/call/call_video_stage.dart';
import 'package:legalmate/widgets/call/call_video_tile.dart';

void main() {
  group('CallVideoTile.videoSize', () {
    const upright = Size(400, 800);

    test('a wide picture on an upright screen', () {
      // Whole: as wide as the screen, with bands above and below.
      expect(
        CallVideoTile.videoSize(upright, 16 / 9, BoxFit.contain),
        const Size(400, 225),
      );
      // Filling: as tall as the screen, the sides cut off.
      final cover = CallVideoTile.videoSize(upright, 16 / 9, BoxFit.cover);
      expect(cover.height, 800);
      expect(cover.width, closeTo(800 * 16 / 9, 0.001));
    });

    test('an unknown shape fills the tile', () {
      expect(CallVideoTile.videoSize(upright, null, BoxFit.contain), upright);
    });
  });

  test('callTimeLeft counts down and stops at zero', () {
    final now = DateTime(2026, 11, 26, 10);
    expect(callTimeLeft(now.add(const Duration(minutes: 25)), now), '25:00');
    expect(
      callTimeLeft(now.add(const Duration(hours: 1, seconds: 5)), now),
      '1:00:05',
    );
    expect(callTimeLeft(now.subtract(const Duration(minutes: 1)), now), '0:00');
  });

  Future<List<String>> pumpStage(
    WidgetTester tester, {
    required double? localAspect,
    required double? remoteAspect,
  }) async {
    final events = <String>[];
    CallFeedView feed(String key, double? aspect) => CallFeedView(
      video: SizedBox(key: Key(key)),
      aspect: aspect,
      cameraOn: true,
      placeholder: (_) => const SizedBox.shrink(),
    );
    await tester.pumpWidget(
      MaterialApp(
        home: CallVideoStage(
          local: feed('local', localAspect),
          remote: feed('remote', remoteAspect),
          remotePresent: true,
          pipInsets: EdgeInsets.zero,
          onTap: () {},
          onMinimize: () => events.add('minimize'),
        ),
      ),
    );
    return events;
  }

  Future<void> swipeDown(WidgetTester tester) async {
    await tester.fling(
      find.byKey(const Key('call.tile.remote')),
      const Offset(0, 200),
      1500,
    );
    await tester.pumpAndSettle();
  }

  Rect tileOf(WidgetTester tester, String feed) =>
      tester.getRect(find.byKey(Key('call.tile.$feed')));

  testWidgets('split, each picture takes the height of its shape', (
    tester,
  ) async {
    tester.view.physicalSize =
        const Size(400, 900) * tester.view.devicePixelRatio;
    addTearDown(tester.view.reset);
    // An upright phone camera and a wide web camera: no band between.
    final events = await pumpStage(
      tester,
      localAspect: 3 / 4,
      remoteAspect: 4 / 3,
    );
    await swipeDown(tester);
    final local = tileOf(tester, 'local');
    final remote = tileOf(tester, 'remote');
    expect(local.height, closeTo(400 / (3 / 4), 0.01));
    expect(remote.height, closeTo(400 / (4 / 3), 0.01));
    expect(remote.top, closeTo(local.bottom, 0.01));
    // The pair is centred.
    expect(local.top, closeTo(900 - remote.bottom, 0.01));

    // A second swipe down shrinks the call.
    expect(events, isEmpty);
    await swipeDown(tester);
    expect(events, ['minimize']);
  });

  testWidgets('split, a wide picture keeps its height when both do not fit', (
    tester,
  ) async {
    tester.view.physicalSize =
        const Size(400, 700) * tester.view.devicePixelRatio;
    addTearDown(tester.view.reset);
    await pumpStage(tester, localAspect: 9 / 16, remoteAspect: 16 / 9);
    await swipeDown(tester);
    expect(tileOf(tester, 'remote').height, closeTo(225, 0.01));
    expect(tileOf(tester, 'local'), const Rect.fromLTWH(0, 0, 400, 475));
  });

  testWidgets('sideways, a swipe down puts the two side by side', (
    tester,
  ) async {
    tester.view.physicalSize =
        const Size(896, 414) * tester.view.devicePixelRatio;
    addTearDown(tester.view.reset);
    CallFeedView feed(String key) => CallFeedView(
      video: SizedBox(key: Key(key)),
      aspect: 16 / 9,
      cameraOn: true,
      placeholder: (_) => const SizedBox.shrink(),
    );
    await tester.pumpWidget(
      MaterialApp(
        home: CallVideoStage(
          local: feed('local'),
          remote: feed('remote'),
          remotePresent: true,
          pipInsets: EdgeInsets.zero,
          onTap: () {},
          onMinimize: () {},
        ),
      ),
    );
    Rect tile(String feed) =>
        tester.getRect(find.byKey(Key('call.tile.$feed')));
    // The small window takes the wide shape of its picture.
    final small = tile('local');
    expect(small.width, greaterThan(small.height));

    await tester.fling(
      find.byKey(const Key('call.tile.remote')),
      const Offset(0, 200),
      1500,
    );
    await tester.pumpAndSettle();
    // Ourselves on the left.
    expect(tile('local'), const Rect.fromLTWH(0, 0, 448, 414));
    expect(tile('remote'), const Rect.fromLTWH(448, 0, 448, 414));
  });
}
