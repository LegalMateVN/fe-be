import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/layout/floating_nav_bar.dart';
import 'package:legalmate/widgets/ui/stat_card.dart';
import 'package:legalmate/widgets/ui/titled_card.dart';

// A 354dp-wide phone (Realme RMX3700, 2026-11-16) squeezed a card title to
// one word per line and cut the outer tab labels.
void main() {
  Future<void> pumpNarrow(WidgetTester tester, Widget child) async {
    tester.view.physicalSize = const Size(354 * 3, 800 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Scaffold(body: child),
      ),
    );
  }

  testWidgets('a card title stays on one line beside a long link', (
    tester,
  ) async {
    await pumpNarrow(
      tester,
      Padding(
        padding: const EdgeInsets.all(16),
        child: TitledCard(
          title: 'Tài khoản nhận tiền',
          actionLabel: 'Quản lý tài khoản ngân hàng',
          onAction: () {},
          child: const SizedBox(height: 40),
        ),
      ),
    );
    final title = tester.getSize(find.text('Tài khoản nhận tiền'));
    final link = tester.getSize(find.text('Quản lý tài khoản ngân hàng'));
    // One line each: the link went under the title, not beside it.
    expect(title.height, lessThan(link.height * 1.6));
    expect(
      tester.getTopLeft(find.text('Quản lý tài khoản ngân hàng')).dy,
      greaterThan(tester.getBottomLeft(find.text('Tài khoản nhận tiền')).dy),
    );
  });

  testWidgets('every tab label fits inside its tab', (tester) async {
    const labels = [
      'Tổng quan',
      'Lịch hẹn',
      'Tin nhắn',
      'Thu nhập',
      'Tài khoản',
    ];
    await pumpNarrow(
      tester,
      Align(
        alignment: Alignment.bottomCenter,
        child: FloatingNavBar(
          items: [
            for (final label in labels)
              NavItem(
                icon: Icons.circle_outlined,
                activeIcon: Icons.circle,
                label: label,
              ),
          ],
          currentIndex: 0,
          onTap: (_) {},
        ),
      ),
    );
    for (final label in labels) {
      final tab = tester.getRect(find.byKey(Key('nav.$label')));
      final text = tester.getRect(find.text(label));
      expect(text.left, greaterThanOrEqualTo(tab.left), reason: label);
      expect(text.right, lessThanOrEqualTo(tab.right), reason: label);
      // Not faded out at the end either.
      expect(
        tester
            .renderObject<RenderParagraph>(find.text(label))
            .debugHasOverflowShader,
        isFalse,
        reason: label,
      );
    }
  });

  testWidgets('two stat cards keep one number size and one height', (
    tester,
  ) async {
    await pumpNarrow(
      tester,
      Padding(
        padding: const EdgeInsets.all(16),
        child: StatCardRow(
          cards: [
            StatCard(
              key: const Key('long'),
              icon: Icons.account_balance_wallet_rounded,
              label: 'Rút được',
              value: '165.978.000 ₫',
              onTap: () {},
            ),
            StatCard(
              key: const Key('short'),
              icon: Icons.schedule_rounded,
              label: 'Đang chờ',
              value: '252.000 ₫',
              onTap: () {},
            ),
          ],
        ),
      ),
    );
    double fontSize(String text) =>
        tester.widget<Text>(find.text(text)).style!.fontSize!;
    expect(fontSize('165.978.000 ₫'), fontSize('252.000 ₫'));
    expect(
      tester.getSize(find.byKey(const Key('long'))).height,
      tester.getSize(find.byKey(const Key('short'))).height,
    );
    // Shrunk to fit, not cut.
    expect(fontSize('165.978.000 ₫'), lessThan(24));
    expect(tester.takeException(), isNull);
  });
}
