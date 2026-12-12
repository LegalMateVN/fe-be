import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/l10n/generated/app_localizations.dart';
import 'package:legalmate/models/account.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/models/paged.dart';
import 'package:legalmate/models/voucher.dart';
import 'package:legalmate/router/notification_target.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/screens/vouchers/voucher_wallet_screen.dart';
import 'package:legalmate/services/core/api_exception.dart';
import 'package:legalmate/services/voucher_service.dart';
import 'package:legalmate/state/voucher_state.dart';
import 'package:legalmate/theme/app_theme.dart';
import 'package:legalmate/utils/new_lawyer_fee.dart';
import 'package:legalmate/utils/notification_text.dart';

// The client's voucher wallet (accountant-voucher.md § B7, V2): the tabs,
// saving a code, and the bell of a handed-out voucher.
class _FakeVoucherService extends VoucherService {
  _FakeVoucherService() : super(Dio());

  final Map<UserVoucherStatus, List<MyVoucher>> lists = {
    for (final status in UserVoucherStatus.values) status: [],
  };
  final List<String> claimed = [];
  ApiException? claimError;

  @override
  Future<Paged<MyVoucher>> mine({
    required UserVoucherStatus status,
    int page = 1,
    int limit = 10,
  }) async => Paged(
    items: lists[status]!,
    page: 1,
    totalPages: 1,
    total: lists[status]!.length,
  );

  @override
  Future<MyVoucher> claim(String code) async {
    claimed.add(code);
    if (claimError != null) throw claimError!;
    final voucher = _voucher(id: 9, name: 'Code voucher', granted: false);
    lists[UserVoucherStatus.available] = [voucher];
    return voucher;
  }
}

MyVoucher _voucher({
  required int id,
  required String name,
  bool granted = true,
  UserVoucherStatus status = UserVoucherStatus.available,
}) => MyVoucher(
  id: id,
  status: status,
  granted: granted,
  name: name,
  description: null,
  code: 'LEGAL50K',
  percent: false,
  discountValue: 50000,
  maxDiscount: null,
  minPrice: 200000,
  appliesTo: 'scheduled',
  firstBookingOnly: true,
  startsAt: DateTime.now().subtract(const Duration(days: 1)),
  endsAt: DateTime.now().add(const Duration(days: 7)),
  usedAt: status == UserVoucherStatus.used ? DateTime.now() : null,
);

void main() {
  Future<void> pumpWallet(
    WidgetTester tester,
    _FakeVoucherService service,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [voucherServiceProvider.overrideWithValue(service)],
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
          home: const VoucherWalletScreen(),
        ),
      ),
    );
    await tester.pumpAndSettle();
  }

  testWidgets('lists the usable vouchers and switches tabs', (tester) async {
    final service = _FakeVoucherService()
      ..lists[UserVoucherStatus.available] = [
        _voucher(id: 1, name: 'Gift voucher'),
      ]
      ..lists[UserVoucherStatus.used] = [
        _voucher(id: 2, name: 'Spent voucher', status: UserVoucherStatus.used),
      ];
    await pumpWallet(tester, service);

    expect(find.text('Gift voucher'), findsOneWidget);
    expect(find.text('A gift from LegalMateVN'), findsOneWidget);
    expect(find.text('Scheduled'), findsOneWidget);
    expect(find.text('First booking'), findsOneWidget);
    expect(find.textContaining('Services from'), findsOneWidget);
    expect(find.textContaining('Use by'), findsOneWidget);

    await tester.tap(find.byKey(const Key('segment.UserVoucherStatus.used')));
    await tester.pumpAndSettle();
    expect(find.text('Spent voucher'), findsOneWidget);
    expect(find.textContaining('Used on'), findsOneWidget);

    await tester.tap(
      find.byKey(const Key('segment.UserVoucherStatus.expired')),
    );
    await tester.pumpAndSettle();
    expect(find.text('No expired vouchers.'), findsOneWidget);
  });

  testWidgets('saves a code and shows the new voucher', (tester) async {
    final service = _FakeVoucherService();
    await pumpWallet(tester, service);
    expect(
      find.text('No usable vouchers yet. Got a code? Enter it above.'),
      findsOneWidget,
    );

    await tester.enterText(find.byKey(const Key('voucher.code')), 'legal50k');
    await tester.pump();
    await tester.tap(find.byKey(const Key('voucher.save')));
    await tester.pumpAndSettle();

    expect(service.claimed, ['legal50k']);
    expect(
      find.text('“Code voucher” was added to your vouchers.'),
      findsOneWidget,
    );
    expect(find.text('Code voucher'), findsOneWidget);
    expect(find.text('Saved with code LEGAL50K'), findsOneWidget);
  });

  testWidgets('shows why a code was refused', (tester) async {
    final service = _FakeVoucherService()
      ..claimError = const ApiException(
        statusCode: 400,
        message: 'This voucher code is not valid',
      );
    await pumpWallet(tester, service);

    await tester.enterText(find.byKey(const Key('voucher.code')), 'NOPE1234');
    await tester.pump();
    await tester.tap(find.byKey(const Key('voucher.save')));
    await tester.pumpAndSettle();

    expect(find.text('This voucher code is not valid'), findsOneWidget);
  });

  test('a handed-out voucher reads and opens the voucher wallet', () {
    final endsAt = DateTime.utc(2026, 12, 20, 10);
    final notification = AppNotification(
      id: 1,
      type: 'voucher_granted',
      data: {
        'campaignId': 3,
        'name': 'Loyal clients',
        'discountType': 'fixed',
        'discountValue': 50000,
        'maxDiscount': null,
        'endsAt': endsAt.toIso8601String(),
      },
      createdAt: DateTime.now(),
    );

    final text = notificationText(
      notification,
      languageCode: 'en',
      role: UserRole.user,
    );
    expect(text, startsWith('You got the voucher “Loyal clients”: '));
    expect(text, contains('50,000'));
    expect(text, contains('use it by ${formatFeeEnd(endsAt)}'));
    expect(notificationTarget(notification, UserRole.user), Routes.vouchers);
  });
}
