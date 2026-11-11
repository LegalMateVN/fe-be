import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/models/consultation.dart';
import 'package:legalmate/models/lawyer_query.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/account_state.dart';
import 'package:legalmate/state/booking_state.dart';
import 'package:legalmate/state/consultation_state.dart';
import 'package:legalmate/state/lawyer_state.dart';

import 'harness.dart';

// Steps 4a-4b on the emulator against the real backend, as demoClient with
// demoLawyer (mobile-app.md §11.5): book the first free time, look at the
// booking, then cancel it, so the wallet gets the full price back and the
// lawyer's time is free again.
//
//   flutter drive --driver=test_driver/integration_test.dart \
//     --target=integration_test/booking_test.dart
void main() {
  final harness = Harness(
    IntegrationTestWidgetsFlutterBinding.ensureInitialized(),
  );
  setUp(harness.resetPerTest);

  testWidgets('a client books a lawyer, then cancels', (tester) async {
    await harness.start(tester, email: demoClient);
    final container = harness.container;

    container
        .read(lawyerSearchProvider.notifier)
        .search(const LawyerQuery(search: 'Nguyễn Minh Tuấn'));
    await harness.pumpUntil(
      tester,
      () => !container.read(lawyerSearchProvider).loading,
    );
    final slug = container.read(lawyerSearchProvider).items.first.slug;

    await harness.push(tester, Routes.lawyerProfile(slug));
    await harness.pumpUntil(
      tester,
      () => container.read(lawyerProfileProvider(slug)).hasValue,
    );
    await tester.tap(find.byKey(const Key('profile.book')));
    await harness.pumpUntil(
      tester,
      () => container.read(lawyerAvailabilityProvider(slug)).hasValue,
    );
    await harness.screenshot(tester, '30-booking-form');

    final slots = find.byWidgetPredicate(
      (widget) =>
          widget.key is ValueKey<String> &&
          (widget.key! as ValueKey<String>).value.startsWith('booking.slot.'),
    );
    if (slots.evaluate().isEmpty) {
      // The demo windows are seeded relative to the seeding day.
      expect(find.byKey(const Key('booking.noSlots')), findsOneWidget);
      markTestSkipped('No free time left: run the demo seed again.');
      return;
    }
    await tester.tap(slots.first);
    await tester.enterText(
      find.byKey(const Key('booking.problem')),
      'Tranh chấp tiền cọc khi thuê nhà, chủ nhà không trả lại cọc.',
    );
    await harness.settle(tester);
    await tester.drag(find.byType(ListView).first, const Offset(0, -600));
    await harness.settle(tester);
    await harness.screenshot(tester, '31-booking-summary');

    await tester.tap(find.byKey(const Key('booking.submit')));
    await harness.pumpUntil(
      tester,
      () => container.read(walletSummaryProvider).hasValue,
    );
    await harness.screenshot(tester, '32-booking-confirm');
    final balance = container.read(walletSummaryProvider).value!.balance;
    if (find.byKey(const Key('booking.topUp')).evaluate().isNotEmpty) {
      markTestSkipped('$demoClient has too little in the wallet to book.');
      return;
    }

    await tester.tap(find.byKey(const Key('booking.confirm')));
    await harness.pumpUntil(
      tester,
      () => harness.shows(const Key('booking.sent')),
    );
    await harness.screenshot(tester, '33-booking-sent');

    await tester.tap(find.byKey(const Key('booking.viewConsultation')));
    await harness.pumpUntil(
      tester,
      () => harness.shows(const Key('consultation.cancel')),
    );
    await harness.screenshot(tester, '34-consultation-requested');

    await tester.tap(find.byKey(const Key('consultation.cancel')));
    await harness.settle(tester);
    await tester.enterText(
      find.byKey(const Key('consultation.cancelReason')),
      'Integration test',
    );
    await tester.tap(find.byKey(const Key('consultation.cancelConfirm')));
    await harness.pumpUntil(
      tester,
      () => !harness.shows(const Key('consultation.cancel')),
    );
    await harness.screenshot(tester, '35-consultation-cancelled');

    // Fully refunded: the same balance as before booking.
    final wallet = container.listen(walletSummaryProvider, (_, _) {});
    addTearDown(wallet.close);
    container.invalidate(walletSummaryProvider);
    await harness.pumpUntil(
      tester,
      () => container.read(walletSummaryProvider).hasValue,
    );
    expect(container.read(walletSummaryProvider).value!.balance, balance);

    // Step 4b: the cancelled booking is under "Đã qua" in the bookings tab.
    container.read(routerProvider).go(Routes.consultations);
    await harness.settle(tester);
    await tester.tap(find.byKey(const Key('consultations.tab.past')));
    await harness.pumpUntil(
      tester,
      () => !container
          .read(clientConsultationsProvider(ClientConsultationTab.past))
          .loading,
    );
    final past = container
        .read(clientConsultationsProvider(ClientConsultationTab.past))
        .items;
    expect(past.first.status, ConsultationStatus.cancelled);
    await harness.screenshot(tester, '36-consultations-past');
  });
}
