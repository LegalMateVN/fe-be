import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/account.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/models/topup.dart';
import 'package:legalmate/models/wallet.dart';
import 'package:legalmate/models/withdrawal.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/router/routes/wallet_routes.dart';
import 'package:legalmate/state/wallet_state.dart';
import 'package:legalmate/utils/banks.dart';

import '../support/app_harness.dart';
import '../support/fakes_wallet.dart';

void main() {
  late FakeBackend backend;
  late ProviderContainer container;

  setUp(() {
    backend = FakeBackend();
    container = ProviderContainer(
      overrides: [
        ...testOverrides(backend, MemorySessionStore()),
        topupPollIntervalProvider.overrideWithValue(Duration.zero),
      ],
    );
    addTearDown(container.dispose);
  });

  group('models', () {
    test('reads ledger rows, top-ups and withdrawals', () {
      final row = WalletTransaction.fromJson(
        transactionJson(type: 'platform_fee', direction: 'debit'),
      );
      expect(row.type, WalletTransactionType.platformFee);
      expect(row.isCredit, isFalse);
      expect(
        WalletTransaction.fromJson(transactionJson(type: 'new_kind')).type,
        WalletTransactionType.unknown,
      );

      final order = TopupOrder.fromJson(topupOrderJson());
      expect(order.orderCode, 1792493859898123);
      expect(order.canResume, isTrue);
      expect(
        TopupOrder.fromJson(topupOrderJson(status: 'expired')).canResume,
        isFalse,
      );
      expect(TopupStatus.expired.isUnpaidEnd, isTrue);

      final options = TopupOptions.fromJson(topupOptionsJson(momo: false));
      expect(options.providers.map((p) => p.enabled), [true, false]);

      final withdrawal = Withdrawal.fromJson(
        withdrawalJson(status: 'processing'),
      );
      expect(withdrawal.status, WithdrawalStatus.processing);
      expect(withdrawal.bankCode, 'VCB');
      expect(
        WithdrawalOptions.fromJson(withdrawalOptionsJson()).maxAmount,
        1500000,
      );
    });

    test('labels banks and masks account numbers like the web', () {
      expect(bankLabel('CTG', 'whatever'), 'VietinBank');
      expect(bankLabel('XYZ', 'Old Bank'), 'Old Bank');
      expect(maskAccountNumber('0123456789'), '••••6789');
      expect(maskAccountNumber('123456'), '••3456');
      expect(isValidAccountNumber('12345'), isFalse);
      expect(isValidAccountNumber('123456'), isTrue);
    });
  });

  test('the gateway says not paid from MoMo resultCode or PayOS cancel', () {
    expect(gatewaySaysNotPaid({'resultCode': '0'}), isFalse);
    expect(gatewaySaysNotPaid({'resultCode': '1006'}), isTrue);
    expect(gatewaySaysNotPaid({'cancel': 'true', 'code': '00'}), isTrue);
    expect(gatewaySaysNotPaid({}), isFalse);
  });

  test('top-up and withdrawal notifications open the wallet pages', () {
    AppNotification notification(String type) => AppNotification(
      id: 1,
      type: type,
      data: const {},
      createdAt: DateTime(2026),
    );
    for (final role in [UserRole.user, UserRole.lawyer]) {
      expect(
        walletNotificationTarget(notification('topup_succeeded'), role),
        Routes.wallet,
      );
      expect(
        walletNotificationTarget(notification('withdrawal_rejected'), role),
        Routes.withdraw,
      );
      expect(
        walletNotificationTarget(
          notification('withdrawal_transfer_failed'),
          role,
        ),
        Routes.withdraw,
      );
    }
    expect(
      walletNotificationTarget(notification('new_message'), UserRole.user),
      isNull,
    );
  });

  test('the result route carries the gateway query', () {
    expect(Routes.topupResult('42'), '/me/wallet/topups/42');
    expect(
      Routes.topupResult('42', gatewayQuery: {'resultCode': '1006'}),
      '/me/wallet/topups/42?resultCode=1006',
    );
  });

  group('top-up result', () {
    const args = (orderCode: 7, attemptFailed: false);

    test('asks until the order is paid, then refreshes the balance', () async {
      var asked = 0;
      backend
        ..on('GET /wallets/me/topups/7', (_) {
          asked++;
          return FakeResponse.ok(
            topupOrderJson(
              orderCode: 7,
              status: asked < 3 ? 'pending' : 'paid',
            ),
          );
        })
        ..on('GET /wallets/me/transactions', (_) => pagedResponse(const []));
      final sub = container.listen(topupResultProvider(args), (_, _) {});
      final ledger = container.listen(walletTransactionsProvider, (_, _) {});
      addTearDown(sub.close);
      addTearDown(ledger.close);

      await pumpEventQueue(times: 500);
      final state = container.read(topupResultProvider(args));
      expect(asked, 3);
      expect(state.order!.status, TopupStatus.paid);
      expect(state.polling, isFalse);
      // The ledger reloaded with the new top-up.
      expect(backend.requestsTo('GET /wallets/me/transactions'), hasLength(2));
    });

    test('stops after a few checks once the gateway said no', () async {
      backend.on(
        'GET /wallets/me/topups/7',
        (_) => FakeResponse.ok(topupOrderJson(orderCode: 7)),
      );
      const failed = (orderCode: 7, attemptFailed: true);
      final sub = container.listen(topupResultProvider(failed), (_, _) {});
      addTearDown(sub.close);

      await pumpEventQueue(times: 500);
      expect(
        backend.requestsTo('GET /wallets/me/topups/7'),
        hasLength(TopupResultController.maxPollsAfterFailedAttempt),
      );
      final state = container.read(topupResultProvider(failed));
      expect(state.polling, isFalse);
      expect(state.attemptFailed, isTrue);

      // Back from the gateway again, this time without a refusal.
      container
          .read(topupResultProvider(failed).notifier)
          .gatewayReturned(const {});
      await pumpEventQueue(times: 500);
      expect(
        container.read(topupResultProvider(failed)).attemptFailed,
        isFalse,
      );
      expect(
        backend.requestsTo('GET /wallets/me/topups/7'),
        hasLength(
          TopupResultController.maxPollsAfterFailedAttempt +
              TopupResultController.maxPolls,
        ),
      );
    });

    test('cancels the order', () async {
      backend
        ..on(
          'GET /wallets/me/topups/7',
          (_) => FakeResponse.ok(topupOrderJson(orderCode: 7)),
        )
        ..on(
          'POST /wallets/me/topups/7/cancel',
          (_) => FakeResponse.ok(
            topupOrderJson(orderCode: 7, status: 'cancelled'),
          ),
        );
      final sub = container.listen(topupResultProvider(args), (_, _) {});
      addTearDown(sub.close);
      await container.read(topupResultProvider(args).notifier).cancel();
      final state = container.read(topupResultProvider(args));
      expect(state.order!.status, TopupStatus.cancelled);
      expect(state.polling, isFalse);
    });
  });

  test('the ledger loads a page at a time', () async {
    backend.on(
      'GET /wallets/me/transactions',
      (request) => pagedResponse(
        [transactionJson(id: request.queryParameters['page'] as int)],
        page: request.queryParameters['page'] as int,
        total: 2,
        limit: 1,
      ),
    );
    final sub = container.listen(walletTransactionsProvider, (_, _) {});
    addTearDown(sub.close);
    await pumpEventQueue(times: 500);
    expect(container.read(walletTransactionsProvider).items, hasLength(1));
    await container.read(walletTransactionsProvider.notifier).loadMore();
    final state = container.read(walletTransactionsProvider);
    expect(state.items.map((t) => t.id), [1, 2]);
    expect(state.hasMore, isFalse);
  });

  test('a top-up asks the gateway to come back to the app', () async {
    backend.on(
      'POST /wallets/me/topups',
      (_) => FakeResponse.ok(topupOrderJson()),
    );
    await container
        .read(topupServiceProvider)
        .create(PaymentProvider.momo, 200000);
    expect(backend.requestsTo('POST /wallets/me/topups').single.data, {
      'provider': 'momo',
      'amount': 200000,
      'client': 'app',
    });
  });
}
