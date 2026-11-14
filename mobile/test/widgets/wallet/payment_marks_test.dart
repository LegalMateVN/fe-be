import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/models/topup.dart';
import 'package:legalmate/models/withdrawal.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/widgets/wallet/bank_logo.dart';
import 'package:legalmate/widgets/wallet/provider_logo.dart';
import 'package:legalmate/widgets/wallet/topup_order_tile.dart';
import 'package:legalmate/widgets/wallet/topup_provider_tile.dart';
import 'package:legalmate/widgets/wallet/withdrawal_tile.dart';

// Gateways and banks show their own marks, like the web's payment-logo.tsx:
// the payOS / MoMo wordmark tiles and the bank's logo (initials here, as
// tests have no network).
void main() {
  Future<void> pump(WidgetTester tester, Widget child) => tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.light(),
      locale: const Locale('vi'),
      supportedLocales: AppLocalizations.supportedLocales,
      localizationsDelegates: const [
        AppLocalizations.delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
      ],
      home: Scaffold(body: ListView(children: [child])),
    ),
  );

  testWidgets('the gateway picker and past top-ups show the wordmarks', (
    tester,
  ) async {
    await pump(
      tester,
      Column(
        children: [
          TopupProviderTile(
            option: const TopupProviderOption(
              provider: PaymentProvider.payos,
              enabled: true,
              sandbox: false,
            ),
            selected: true,
            onTap: () {},
          ),
          TopupOrderTile(
            order: TopupOrder.fromJson({
              'orderCode': 42,
              'provider': 'momo',
              'amount': 100000,
              'status': 'paid',
              'expiresAt': '2026-11-14T03:00:00.000Z',
              'createdAt': '2026-11-14T02:00:00.000Z',
            }),
            onTap: () {},
          ),
        ],
      ),
    );
    expect(find.byKey(const Key('providerLogo.payos')), findsOneWidget);
    expect(find.text('payOS'), findsOneWidget);
    expect(find.byKey(const Key('providerLogo.momo')), findsOneWidget);
    expect(
      find.descendant(
        of: find.byType(ProviderLogo),
        matching: find.text('MoMo'),
      ),
      findsOneWidget,
    );
    expect(find.byIcon(Icons.qr_code_2_rounded), findsNothing);
  });

  testWidgets('a withdrawal shows its bank', (tester) async {
    await pump(
      tester,
      WithdrawalTile(
        withdrawal: Withdrawal.fromJson({
          'id': 7,
          'amount': 500000,
          'status': 'pending',
          'bankSnapshot': {
            'bankCode': 'NOPE',
            'bankName': 'Test Bank',
            'accountNumber': '0011223344',
          },
          'createdAt': '2026-11-14T02:00:00.000Z',
        }),
      ),
    );
    final logo = find.byType(BankLogo);
    expect(logo, findsOneWidget);
    // A bank missing from the directory falls back to its initials.
    expect(
      find.descendant(of: logo, matching: find.text('TB')),
      findsOneWidget,
    );
  });
}
