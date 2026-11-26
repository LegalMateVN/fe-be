import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/ui/app_avatar.dart';
import 'package:legalmate/widgets/ui/image_viewer.dart';

void main() {
  testWidgets('shows a picture full screen and closes', (tester) async {
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () => showImageViewer(context, 'http://x.test/a.png'),
            child: const Text('open'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();
    expect(find.byType(InteractiveViewer), findsOneWidget);
    // A picture that can't load says so instead of failing.
    expect(find.byIcon(Icons.broken_image_outlined), findsOneWidget);
    await tester.tap(find.byKey(const Key('imageViewer.close')));
    await tester.pumpAndSettle();
    expect(find.byType(InteractiveViewer), findsNothing);
  });

  Widget avatarApp(String? url) => MaterialApp(
    theme: AppTheme.light(),
    localizationsDelegates: AppLocalizations.localizationsDelegates,
    supportedLocales: AppLocalizations.supportedLocales,
    home: Scaffold(
      body: AppAvatar(name: 'Le Hoang Nam', imageUrl: url, viewable: true),
    ),
  );

  testWidgets('a viewable avatar opens its photo full screen', (tester) async {
    await tester.pumpWidget(avatarApp('http://x.test/avatar.png'));
    await tester.tap(find.byKey(const Key('avatar.view')));
    await tester.pumpAndSettle();
    expect(find.byType(InteractiveViewer), findsOneWidget);
    await tester.tap(find.byKey(const Key('imageViewer.close')));
    await tester.pumpAndSettle();
    expect(find.byType(InteractiveViewer), findsNothing);
  });

  testWidgets('an avatar without a photo has nothing to open', (tester) async {
    await tester.pumpWidget(avatarApp(null));
    expect(find.byKey(const Key('avatar.view')), findsNothing);
    expect(find.text('LN'), findsOneWidget);
  });
}
