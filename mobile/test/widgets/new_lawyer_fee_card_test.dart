import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/models/lawyer_service.dart';
import 'package:legalmate/state/lawyer_service_state.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/utils/new_lawyer_fee.dart';
import 'package:legalmate/widgets/lawyer/new_lawyer_fee_card.dart';

// The new-lawyer fee (accountant-voucher.md § B8 L1) on the lawyer's home:
// the card while it runs, with a countdown, and nothing without it; the
// services page's "you receive" line and the fee label of a consultation.
void main() {
  Future<AppLocalizations> pumpCard(
    WidgetTester tester,
    MyLawyerFee fee, {
    VoidCallback? onTap,
  }) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [myLawyerFeeProvider.overrideWith((ref) async => fee)],
        child: MaterialApp(
          theme: AppTheme.light(),
          locale: const Locale('en'),
          supportedLocales: AppLocalizations.supportedLocales,
          localizationsDelegates: const [
            AppLocalizations.delegate,
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          home: Scaffold(body: NewLawyerFeeCard(onTap: onTap ?? () {})),
        ),
      ),
    );
    await tester.pump();
    await tester.pump();
    return AppLocalizations.of(tester.element(find.byType(Scaffold)));
  }

  testWidgets('shows the lower fee, its end and a countdown', (tester) async {
    final endsAt = DateTime.now().add(
      const Duration(days: 2, hours: 3, minutes: 4, seconds: 30),
    );
    var tapped = false;
    await pumpCard(
      tester,
      MyLawyerFee(
        platformFeePercent: 10,
        newLawyerFee: NewLawyerFee(
          percent: 7,
          standardPercent: 10,
          endsAt: endsAt,
        ),
      ),
      onTap: () => tapped = true,
    );

    expect(
      find.text('New-member offer: the platform fee is only 7%'),
      findsOneWidget,
    );
    expect(
      find.text(
        'Clients who hire you before ${formatFeeEnd(endsAt)} are charged a 7% fee, '
        'even if the consultation takes place later. After that the fee is 10%.',
      ),
      findsOneWidget,
    );
    final countdown = find.byKey(const Key('lawyer.newLawyerFee.countdown'));
    expect(tester.widget<Text>(countdown).data, startsWith('2d 03:04:'));

    await tester.tap(find.byKey(const Key('lawyer.newLawyerFee')));
    expect(tapped, isTrue);
    // Unmount, so the countdown's timer stops.
    await tester.pumpWidget(const SizedBox());
  });

  testWidgets('shows nothing without a running promotion', (tester) async {
    await pumpCard(tester, const MyLawyerFee(platformFeePercent: 10));
    expect(find.byKey(const Key('lawyer.newLawyerFee')), findsNothing);
  });

  testWidgets('says what the lawyer receives and the fee charged', (
    tester,
  ) async {
    final l10n = await pumpCard(
      tester,
      const MyLawyerFee(platformFeePercent: 10),
    );
    final endsAt = DateTime(2026, 12, 12, 14);
    const standard = ServiceRules(
      slotStepMinutes: 30,
      minServicePrice: 50000,
      maxServicePrice: 10000000,
      platformFeePercent: 10,
    );
    final promoted = ServiceRules(
      slotStepMinutes: 30,
      minServicePrice: 50000,
      maxServicePrice: 10000000,
      platformFeePercent: 10,
      newLawyerFee: NewLawyerFee(
        percent: 7,
        standardPercent: 10,
        endsAt: endsAt,
      ),
    );

    expect(
      youReceiveText(l10n, 500000, standard),
      'You receive ₫450,000 (90%)',
    );
    expect(
      youReceiveText(l10n, 500000, promoted),
      'You receive ₫465,000 (93%) until ${formatFeeEnd(endsAt)}, '
      'then ₫450,000 (90%)',
    );
    expect(feeLabel(l10n, 7, 10), '7% fee · new-member offer');
    expect(feeLabel(l10n, 10, 10), '10% fee');
    expect(keepPercent(7.5), '92.5%');
  });
}
