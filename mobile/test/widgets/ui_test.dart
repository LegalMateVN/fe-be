import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/services/core/api_exception.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/layout/floating_nav_bar.dart';
import 'package:legalmate/widgets/ui/app_button.dart';
import 'package:legalmate/widgets/ui/app_chip.dart';
import 'package:legalmate/widgets/ui/app_text_field.dart';
import 'package:legalmate/widgets/ui/count_badge.dart';
import 'package:legalmate/widgets/ui/password_field.dart';
import 'package:legalmate/widgets/ui/password_rules.dart';
import 'package:legalmate/widgets/ui/state_views.dart';

// The shared building blocks of widgets/ui (mobile-app.md §5.2, 7).
void main() {
  Future<void> pump(WidgetTester tester, Widget child) => tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.light(),
      locale: const Locale('en'),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Scaffold(
        body: Padding(padding: const EdgeInsets.all(16), child: child),
      ),
    ),
  );

  testWidgets('AppButton taps, and ignores taps while loading or disabled', (
    tester,
  ) async {
    var taps = 0;
    await pump(tester, AppButton(label: 'Save', onPressed: () => taps++));
    await tester.tap(find.text('Save'));
    expect(taps, 1);

    await pump(
      tester,
      AppButton(label: 'Save', loading: true, onPressed: () => taps++),
    );
    expect(find.text('Save'), findsNothing);
    await tester.tap(find.byType(AppButton));
    expect(taps, 1);

    await pump(tester, const AppButton(label: 'Save', onPressed: null));
    await tester.tap(find.text('Save'));
    expect(taps, 1);
  });

  testWidgets('AppTextField shows the required star, clears, validates', (
    tester,
  ) async {
    final controller = TextEditingController();
    final form = GlobalKey<FormState>();
    await pump(
      tester,
      Form(
        key: form,
        child: AppTextField(
          controller: controller,
          fieldKey: const Key('field'),
          label: 'Email',
          required: true,
          validator: (v) => (v ?? '').isEmpty ? 'Email is required' : null,
        ),
      ),
    );
    expect(find.text('Email *'), findsOneWidget);

    expect(form.currentState!.validate(), isFalse);
    await tester.pump();
    expect(find.text('Email is required'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('field')), 'a@b.vn');
    await tester.pump();
    expect(form.currentState!.validate(), isTrue);
    await tester.tap(find.byIcon(Icons.close_rounded));
    expect(controller.text, isEmpty);
  });

  testWidgets('PasswordField hides the text until the eye is tapped', (
    tester,
  ) async {
    await pump(
      tester,
      PasswordField(
        controller: TextEditingController(),
        fieldKey: const Key('pw'),
        label: 'Password',
      ),
    );
    EditableText editable() =>
        tester.widget<EditableText>(find.byType(EditableText));
    expect(editable().obscureText, isTrue);
    await tester.tap(find.byIcon(Icons.visibility_off_outlined));
    await tester.pump();
    expect(editable().obscureText, isFalse);
  });

  testWidgets('PasswordRules ticks each rule as it is met', (tester) async {
    await pump(tester, const PasswordRules(password: 'abc'));
    expect(find.byKey(const Key('rule.lowercase.true')), findsOneWidget);
    expect(find.byKey(const Key('rule.length.false')), findsOneWidget);
    expect(find.byKey(const Key('rule.uppercase.false')), findsOneWidget);

    await pump(tester, const PasswordRules(password: 'Demo@123'));
    expect(find.byKey(const Key('rule.special.true')), findsOneWidget);
    expect(find.byKey(const Key('rule.length.true')), findsOneWidget);
  });

  testWidgets('CountBadge caps at 99+, AppChip shows its count', (
    tester,
  ) async {
    await pump(tester, const CountBadge(250));
    expect(find.text('99+'), findsOneWidget);

    var tapped = false;
    await pump(
      tester,
      AppChip(
        label: 'Unread',
        count: 20,
        selected: true,
        onTap: () => tapped = true,
      ),
    );
    expect(find.text('20'), findsOneWidget);
    await tester.tap(find.text('Unread'));
    expect(tapped, isTrue);
  });

  testWidgets('FloatingNavBar reports the tab tapped and shows badges', (
    tester,
  ) async {
    int? tapped;
    await pump(
      tester,
      Align(
        alignment: Alignment.bottomCenter,
        child: FloatingNavBar(
          currentIndex: 0,
          onTap: (i) => tapped = i,
          items: const [
            NavItem(
              icon: Icons.home_outlined,
              activeIcon: Icons.home,
              label: 'Home',
            ),
            NavItem(
              icon: Icons.chat_outlined,
              activeIcon: Icons.chat,
              label: 'Messages',
              badge: 3,
            ),
          ],
        ),
      ),
    );
    expect(find.byIcon(Icons.home), findsOneWidget);
    expect(find.text('3'), findsOneWidget);
    await tester.tap(find.byKey(const Key('nav.Messages')));
    expect(tapped, 1);
  });

  testWidgets('ErrorState shows the backend message, or "cannot connect"', (
    tester,
  ) async {
    var retried = false;
    await pump(
      tester,
      ErrorState(
        error: const ApiException(statusCode: 403, message: 'Forbidden here'),
        onRetry: () => retried = true,
      ),
    );
    expect(find.text('Forbidden here'), findsOneWidget);
    await tester.tap(find.text('Try again'));
    expect(retried, isTrue);

    await pump(tester, ErrorState(error: const ApiException(), onRetry: () {}));
    expect(
      find.text('Unable to connect to the server. Please try again later.'),
      findsOneWidget,
    );
  });
}
