import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/screens/common/splash_screen.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/ui/brand_logo.dart';

// The wait screen shows the LM logo (the launcher icon's picture), not the
// scale glyph it had before, in both themes.
void main() {
  Future<void> pump(WidgetTester tester, ThemeData theme) =>
      tester.pumpWidget(MaterialApp(theme: theme, home: const SplashScreen()));

  for (final (name, theme) in [
    ('light', AppTheme.light()),
    ('dark', AppTheme.dark()),
  ]) {
    testWidgets('the wait screen shows the LM logo ($name)', (tester) async {
      await pump(tester, theme);

      final logo = find.byWidgetPredicate(
        (w) =>
            w is Image &&
            w.image is ResizeImage &&
            ((w.image as ResizeImage).imageProvider as AssetImage).assetName ==
                BrandMark.asset,
      );
      expect(logo, findsOneWidget);
      expect(find.text('LegalMateVN'), findsOneWidget);
      // Where and how big the native splash drew it, so nothing jumps.
      final tile = find.byType(BrandMark);
      expect(
        tester.getCenter(tile),
        tester.getCenter(find.byType(SplashScreen)),
      );
      expect(tester.getSize(tile), const Size.square(BrandMark.splashSize));
      expect(
        tester.getTopLeft(find.text('LegalMateVN')).dy,
        greaterThan(tester.getBottomLeft(tile).dy),
      );
      expect(find.byIcon(Icons.balance_rounded), findsNothing);
      expect(tester.takeException(), isNull);
    });
  }
}
