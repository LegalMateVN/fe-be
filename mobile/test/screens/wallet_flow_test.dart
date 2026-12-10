import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/state/wallet_state.dart';

import '../support/app_harness.dart';
import '../support/fakes_wallet.dart';

// The wallet (step 5) on a fake backend: balances and ledger, topping up
// through a fake gateway page, withdrawing with the mailed code, and the
// bank accounts.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late FakePaymentBrowser browser;

  setUp(() {
    browser = FakePaymentBrowser();
    backend = FakeBackend()
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok(walletJson(balance: 1500000)),
      )
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me/transactions',
        (_) => pagedResponse([
          transactionJson(
            id: 2,
            type: 'consultation_hold',
            direction: 'debit',
            amount: 300000,
            balanceAfter: 1500000,
            note: 'Phiên tư vấn',
          ),
          transactionJson(id: 1, amount: 1800000, balanceAfter: 1800000),
        ]),
      );
    stubCatalog(backend);
    store = MemorySessionStore();
  });

  Future<void> openWallet(WidgetTester tester, {String role = 'user'}) async {
    signedInAs(backend, store, userJson(role: role));
    await pumpTestApp(
      tester,
      backend,
      store,
      height: 1600,
      overrides: [
        paymentBrowserProvider.overrideWithValue(browser),
        topupPollIntervalProvider.overrideWithValue(
          const Duration(milliseconds: 10),
        ),
      ],
    );
    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.walletMenu')));
    await tester.pumpAndSettle();
  }

  testWidgets('a client sees the balance, the ledger and both actions', (
    tester,
  ) async {
    await openWallet(tester);
    expect(find.text('Available balance'), findsOneWidget);
    expect(find.text('₫1,500,000'), findsWidgets);
    expect(find.text('Pending settlement'), findsNothing);
    expect(find.text('Consultation payment'), findsOneWidget);
    expect(find.text('Phiên tư vấn'), findsOneWidget);
    expect(find.text('−₫300,000'), findsOneWidget);
    expect(find.text('+₫1,800,000'), findsOneWidget);
    expect(find.byKey(const Key('wallet.topup')), findsOneWidget);
    expect(find.byKey(const Key('wallet.withdraw')), findsOneWidget);
  });

  testWidgets('the balance is read again each time the wallet opens', (
    tester,
  ) async {
    await openWallet(tester);
    expect(find.text('₫1,500,000'), findsWidgets);
    // A refund lands on the server while the account tab keeps the old
    // summary alive.
    backend.on(
      'GET /wallets/me',
      (_) => FakeResponse.ok(walletJson(balance: 2345000)),
    );
    await tester.tap(find.byKey(const Key('page.back')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.walletMenu')));
    await tester.pumpAndSettle();
    expect(find.text('₫2,345,000'), findsWidgets);
  });

  testWidgets('a lawyer sees the pending earnings and no top-up', (
    tester,
  ) async {
    await openWallet(tester, role: 'lawyer');
    expect(find.text('Pending settlement'), findsOneWidget);
    expect(find.byKey(const Key('wallet.topup')), findsNothing);
  });

  testWidgets('tops up through the gateway page and lands on the result', (
    tester,
  ) async {
    const code = 1792493859898123;
    var polls = 0;
    backend
      ..on(
        'GET /wallets/me/topups/options',
        (_) => FakeResponse.ok(topupOptionsJson()),
      )
      ..on('GET /wallets/me/topups', (_) => pagedResponse(const []))
      ..on(
        'POST /wallets/me/topups',
        (_) => FakeResponse.ok(topupOrderJson(provider: 'momo')),
      )
      ..on('GET /wallets/me/topups/$code', (_) {
        polls++;
        return FakeResponse.ok(
          topupOrderJson(
            provider: 'momo',
            status: polls < 2 ? 'pending' : 'paid',
          ),
        );
      });
    browser.returnTo = Uri.parse('legalmate://topup-result/$code?resultCode=0');

    await openWallet(tester);
    await tester.tap(find.byKey(const Key('wallet.topup')));
    await tester.pumpAndSettle();
    expect(find.text('Top up your wallet'), findsOneWidget);

    // Too little first.
    await tester.enterText(find.byKey(const Key('topup.amount')), '500');
    await tester.tap(find.byKey(const Key('topup.submit')));
    await tester.pumpAndSettle();
    expect(find.text('From ₫10,000 to ₫50,000,000.'), findsWidgets);
    expect(backend.requestsTo('POST /wallets/me/topups'), isEmpty);

    await tester.tap(find.byKey(const Key('topup.provider.momo')));
    await tester.pumpAndSettle();
    expect(find.textContaining('9704 0000 0000 0018'), findsOneWidget);
    await tester.tap(find.byKey(const Key('amount.200000')));
    await tester.tap(find.byKey(const Key('topup.submit')));
    await tester.pumpAndSettle();

    expect(backend.requestsTo('POST /wallets/me/topups').single.data, {
      'provider': 'momo',
      'amount': 200000,
      'client': 'app',
    });
    expect(browser.opened, ['https://pay.test/$code']);
    expect(find.text('Top-up successful'), findsOneWidget);
    expect(find.text('$code'), findsOneWidget);

    // Done goes back to the wallet, not to the form.
    await tester.tap(find.byKey(const Key('topup.done')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('wallet.topup')), findsOneWidget);
  });

  testWidgets('a declined attempt can be paid again on the same page', (
    tester,
  ) async {
    const code = 1792493859898123;
    backend
      ..on(
        'GET /wallets/me/topups/options',
        (_) => FakeResponse.ok(topupOptionsJson()),
      )
      ..on('GET /wallets/me/topups', (_) => pagedResponse(const []))
      ..on(
        'POST /wallets/me/topups',
        (_) => FakeResponse.ok(topupOrderJson(provider: 'momo')),
      )
      ..on(
        'GET /wallets/me/topups/$code',
        (_) => FakeResponse.ok(topupOrderJson(provider: 'momo')),
      )
      ..on(
        'POST /wallets/me/topups/$code/cancel',
        (_) => FakeResponse.ok(
          topupOrderJson(provider: 'momo', status: 'cancelled'),
        ),
      );
    browser.returnTo = Uri.parse(
      'legalmate://topup-result/$code?resultCode=1006',
    );

    await openWallet(tester);
    await tester.tap(find.byKey(const Key('wallet.topup')));
    await tester.pumpAndSettle();
    await tester.enterText(find.byKey(const Key('topup.amount')), '200000');
    await tester.tap(find.byKey(const Key('topup.submit')));
    await tester.pumpAndSettle();
    expect(find.text("The payment didn't go through"), findsOneWidget);
    expect(find.byKey(const Key('topup.reopen')), findsOneWidget);

    await tester.tap(find.byKey(const Key('topup.reopen')));
    await tester.pumpAndSettle();
    expect(browser.opened, hasLength(2));

    await tester.tap(find.byKey(const Key('topup.cancel')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await tester.pumpAndSettle();
    expect(find.text('The payment was cancelled'), findsOneWidget);
    expect(find.byKey(const Key('topup.tryAgain')), findsOneWidget);
  });

  testWidgets('an unpaid order offers to resume or cancel', (tester) async {
    backend
      ..on(
        'GET /wallets/me/topups/options',
        (_) => FakeResponse.ok(topupOptionsJson(momo: false)),
      )
      ..on(
        'GET /wallets/me/topups',
        (_) => pagedResponse([
          topupOrderJson(orderCode: 5),
          topupOrderJson(orderCode: 4, status: 'paid'),
        ]),
      )
      ..on(
        'POST /wallets/me/topups/5/cancel',
        (_) =>
            FakeResponse.ok(topupOrderJson(orderCode: 5, status: 'cancelled')),
      );

    await openWallet(tester);
    await tester.tap(find.byKey(const Key('wallet.topup')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('topup.pendingBanner')), findsOneWidget);
    expect(find.text('Not configured on this server.'), findsOneWidget);
    expect(find.text('Succeeded'), findsOneWidget);

    backend.on(
      'GET /wallets/me/topups',
      (_) => pagedResponse([
        topupOrderJson(orderCode: 5, status: 'cancelled'),
        topupOrderJson(orderCode: 4, status: 'paid'),
      ]),
    );
    await tester.tap(find.byKey(const Key('topup.cancelPending')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await tester.pumpAndSettle();
    expect(
      backend.requestsTo('POST /wallets/me/topups/5/cancel'),
      hasLength(1),
    );
    expect(find.byKey(const Key('topup.pendingBanner')), findsNothing);
  });

  group('withdrawals', () {
    setUp(() {
      backend
        ..on(
          'GET /wallets/me/withdrawals/options',
          (_) => FakeResponse.ok(withdrawalOptionsJson()),
        )
        ..on(
          'GET /bank-accounts',
          (_) => FakeResponse.ok([
            bankAccountJson(),
            bankAccountJson(
              id: 2,
              bankCode: 'TCB',
              accountNumber: '19031234567',
              isDefault: false,
            ),
          ]),
        )
        ..on(
          'GET /wallets/me/withdrawals',
          (_) => pagedResponse([
            withdrawalJson(id: 9, status: 'rejected', adminNote: 'Sai tên'),
          ]),
        );
    });

    Future<void> openWithdraw(WidgetTester tester) async {
      await openWallet(tester);
      await tester.tap(find.byKey(const Key('wallet.withdraw')));
      await tester.pumpAndSettle();
    }

    testWidgets('withdraws to the default account with the mailed code', (
      tester,
    ) async {
      backend
        ..on(
          'POST /wallets/me/withdrawals/code',
          (_) => FakeResponse.ok({
            'sentTo': 'c***@example.com',
            'expiresAt': '2026-11-10T09:00:00.000Z',
          }),
        )
        ..on(
          'POST /wallets/me/withdrawals',
          (request) => (request.data as Map)['code'] == '123456'
              ? FakeResponse.ok(withdrawalJson(id: 10))
              : FakeResponse.error(400, 'Mã xác nhận không đúng'),
        );
      await openWithdraw(tester);
      expect(find.text('Vietcombank'), findsOneWidget);
      expect(find.text('Refused'), findsOneWidget);
      expect(find.text('Sai tên'), findsOneWidget);

      // More than the balance is refused on the phone.
      await tester.enterText(
        find.byKey(const Key('withdraw.amount')),
        '2000000',
      );
      await tester.tap(find.byKey(const Key('withdraw.submit')));
      await tester.pumpAndSettle();
      expect(
        find.text('You can withdraw at most ₫1,500,000 right now.'),
        findsOneWidget,
      );

      await tester.tap(find.byKey(const Key('amount.500000')));
      await tester.tap(find.byKey(const Key('withdraw.submit')));
      await tester.pumpAndSettle();
      expect(
        backend.requestsTo('POST /wallets/me/withdrawals/code').single.data,
        {'bankAccountId': 1, 'amount': 500000},
      );
      expect(
        find.text('Withdraw ₫500,000 to Vietcombank ••••6789.'),
        findsOneWidget,
      );
      expect(find.textContaining('c***@example.com'), findsOneWidget);
      expect(find.text('Send again in 60s'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('withdrawCode.field')),
        '999999',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('withdrawCode.confirm')));
      await tester.pumpAndSettle();
      expect(find.text('Mã xác nhận không đúng'), findsOneWidget);

      await tester.enterText(
        find.byKey(const Key('withdrawCode.field')),
        '123456',
      );
      await tester.pump();
      await tester.tap(find.byKey(const Key('withdrawCode.confirm')));
      await tester.pumpAndSettle();
      expect(
        find.text('Requested ₫500,000. It is held until an admin handles it.'),
        findsOneWidget,
      );
      // The limits and the list were asked again.
      expect(
        backend.requestsTo('GET /wallets/me/withdrawals/options'),
        hasLength(2),
      );
    });

    testWidgets('picks another account and cancels a waiting request', (
      tester,
    ) async {
      backend
        ..on(
          'GET /wallets/me/withdrawals',
          (_) => pagedResponse([withdrawalJson(id: 11)]),
        )
        ..on(
          'POST /wallets/me/withdrawals/11/cancel',
          (_) => FakeResponse.ok(withdrawalJson(id: 11, status: 'cancelled')),
        )
        ..on(
          'POST /wallets/me/withdrawals/code',
          (_) => FakeResponse.error(400, 'Vượt hạn mức'),
        );
      await openWithdraw(tester);

      await tester.tap(find.byKey(const Key('withdraw.account')));
      await tester.pumpAndSettle();
      await tester.tap(find.text('Techcombank').last);
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('amount.100000')));
      await tester.tap(find.byKey(const Key('withdraw.submit')));
      await tester.pumpAndSettle();
      expect(
        backend.requestsTo('POST /wallets/me/withdrawals/code').single.data,
        {'bankAccountId': 2, 'amount': 100000},
      );
      expect(find.text('Vượt hạn mức'), findsOneWidget);

      // The LMW code the owner also sees in the bank's transfer note.
      expect(find.textContaining('Request LMW11'), findsOneWidget);

      await tester.tap(find.byKey(const Key('withdrawal.11.cancel')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('dialog.confirm')));
      await tester.pumpAndSettle();
      expect(
        backend.requestsTo('POST /wallets/me/withdrawals/11/cancel'),
        hasLength(1),
      );
    });

    testWidgets('adds a bank account when there is none', (tester) async {
      var saved = <Map<String, dynamic>>[];
      backend
        ..on('GET /bank-accounts', (_) => FakeResponse.ok(saved))
        ..on('POST /bank-accounts', (request) {
          saved = [
            bankAccountJson(
              id: 3,
              bankCode: (request.data as Map)['bankCode'] as String,
            ),
          ];
          return FakeResponse.ok(saved.single);
        });
      await openWithdraw(tester);
      expect(
        find.text('No bank account yet. Add one to withdraw.'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('withdraw.submit')), findsNothing);

      await tester.tap(find.byKey(const Key('withdraw.addAccount')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('bankForm.save')));
      await tester.pumpAndSettle();
      expect(find.text('Please choose a bank.'), findsOneWidget);
      expect(
        find.text('The account number has 6 to 32 digits.'),
        findsOneWidget,
      );

      await tester.tap(find.byKey(const Key('bankForm.bank')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('bank.MB')));
      await tester.pumpAndSettle();
      await tester.enterText(
        find.byKey(const Key('bankForm.number')),
        '0987654321',
      );
      await tester.enterText(
        find.byKey(const Key('bankForm.holder')),
        'nguyen van b',
      );
      await tester.tap(find.byKey(const Key('bankForm.save')));
      await tester.pumpAndSettle();

      expect(backend.requestsTo('POST /bank-accounts').single.data, {
        'bankCode': 'MB',
        'bankName': 'Ngân hàng TMCP Quân đội',
        'accountNumber': '0987654321',
        'accountHolderName': 'NGUYEN VAN B',
      });
      expect(find.byKey(const Key('withdraw.submit')), findsOneWidget);
    });

    testWidgets('manages the bank accounts', (tester) async {
      backend
        ..on(
          'PATCH /bank-accounts/2',
          (_) => FakeResponse.ok(bankAccountJson(id: 2, isDefault: true)),
        )
        ..on(
          'DELETE /bank-accounts/1',
          (_) =>
              FakeResponse.error(400, 'Tài khoản đang có lệnh rút chờ duyệt'),
        );
      await openWithdraw(tester);
      await tester.tap(find.text('Manage bank accounts'));
      await tester.pumpAndSettle();
      expect(find.text('Bank accounts'), findsOneWidget);

      await tester.tap(find.byKey(const Key('bankAccount.2.menu')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('bankAccount.2.makeDefault')));
      await tester.pumpAndSettle();
      expect(backend.requestsTo('PATCH /bank-accounts/2').single.data, {
        'isDefault': true,
      });

      await tester.tap(find.byKey(const Key('bankAccount.1.menu')));
      await tester.pumpAndSettle();
      expect(find.byKey(const Key('bankAccount.1.makeDefault')), findsNothing);
      await tester.tap(find.byKey(const Key('bankAccount.1.remove')));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(const Key('dialog.confirm')));
      await tester.pumpAndSettle();
      expect(find.text('Tài khoản đang có lệnh rút chờ duyệt'), findsOneWidget);
    });
  });
}
