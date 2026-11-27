import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/theme/tokens/typography.dart';
import 'package:legalmate/widgets/ui/dialogs.dart';

// The confirmation dialog on the narrowest phone tested (Realme, ~354
// logical pixels): no button label is cut to "…". Measured with the app's
// own font: the test font draws every letter as a wide square.
void main() {
  setUpAll(() async {
    final loader = FontLoader(AppFonts.family);
    for (final weight in ['Regular', 'Medium', 'SemiBold', 'Bold']) {
      final bytes = File('assets/fonts/BeVietnamPro-$weight.ttf')
          .readAsBytesSync();
      loader.addFont(Future.value(ByteData.sublistView(bytes)));
    }
    await loader.load();
  });

  Future<void> open(
    WidgetTester tester, {
    required String confirmLabel,
    double width = 354,
  }) async {
    final ratio = tester.view.devicePixelRatio;
    tester.view.physicalSize = Size(width * ratio, 800 * ratio);
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () => showConfirmDialog(
              context,
              title: 'Huỷ liên kết Google?',
              message: 'Sau khi huỷ, bạn chỉ đăng nhập được bằng mật khẩu.',
              confirmLabel: confirmLabel,
              cancelLabel: 'Hủy',
              destructive: true,
            ),
            child: const Text('open'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
  }

  bool cut(WidgetTester tester, String label) =>
      tester.renderObject<RenderParagraph>(find.text(label)).didExceedMaxLines;

  testWidgets('short labels share a row', (tester) async {
    await open(tester, confirmLabel: 'Đăng xuất');

    final cancel = tester.getCenter(find.text('Hủy'));
    final confirm = tester.getCenter(find.text('Đăng xuất'));
    expect(cancel.dy, confirm.dy);
    expect(cut(tester, 'Đăng xuất'), isFalse);
  });

  testWidgets('a label too long for half the row stacks, whole', (
    tester,
  ) async {
    const long = 'Huỷ liên kết tài khoản Google';
    await open(tester, confirmLabel: long);

    expect(cut(tester, long), isFalse);
    expect(cut(tester, 'Hủy'), isFalse);
    // Confirm on top, cancel under it.
    expect(
      tester.getCenter(find.text(long)).dy,
      lessThan(tester.getCenter(find.text('Hủy')).dy),
    );
  });

  testWidgets('"Huỷ liên kết" shows whole at 354 wide', (tester) async {
    await open(tester, confirmLabel: 'Huỷ liên kết');

    expect(cut(tester, 'Huỷ liên kết'), isFalse);
  });
}
