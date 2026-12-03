import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/auth/signed_out_dialog.dart';
import 'package:legalmate/widgets/ui/app_button.dart';

// The dialog of an app that signed itself out: why, and one red button
// that is the only way out of it.
void main() {
  testWidgets('says why and closes only from its red button', (tester) async {
    var closed = false;
    await tester.pumpWidget(
      MaterialApp(
        theme: AppTheme.light(),
        home: Builder(
          builder: (context) => TextButton(
            onPressed: () async {
              await showSignedOutDialog(
                context,
                title: 'Bạn đã bị đăng xuất',
                message: 'Tài khoản vừa đăng nhập trên thiết bị khác',
                signInLabel: 'Đăng nhập lại',
              );
              closed = true;
            },
            child: const Text('open'),
          ),
        ),
      ),
    );
    await tester.tap(find.text('open'));
    await tester.pumpAndSettle();

    expect(find.text('Bạn đã bị đăng xuất'), findsOneWidget);
    expect(
      find.text('Tài khoản vừa đăng nhập trên thiết bị khác'),
      findsOneWidget,
    );
    final button = tester.widget<AppButton>(
      find.byKey(const Key('signedOut.signIn')),
    );
    expect(button.variant, AppButtonVariant.brand);

    // A tap outside does not close it.
    await tester.tapAt(const Offset(5, 5));
    await tester.pumpAndSettle();
    expect(find.text('Bạn đã bị đăng xuất'), findsOneWidget);

    await tester.tap(find.byKey(const Key('signedOut.signIn')));
    await tester.pumpAndSettle();
    expect(find.text('Bạn đã bị đăng xuất'), findsNothing);
    expect(closed, isTrue);
  });
}
