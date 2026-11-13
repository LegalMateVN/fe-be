import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:intl/intl.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/utils/booking_slots.dart' show dayKey;

import '../support/app_harness.dart';
import '../support/fakes_lawyer_area.dart';

// The lawyer's services and open hours (step 8b) on a fake backend (the
// test device speaks English).
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  setUp(() async {
    await resetTestPreferences();
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on('GET /lawyers/me', (_) => FakeResponse.ok(myLawyerJson()))
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.ok(earningsSummaryJson()),
      )
      ..on('GET /lawyers/me/services', (_) => FakeResponse.ok(myServicesJson()))
      ..on(
        'GET /lawyers/me/availabilities',
        (_) => FakeResponse.ok(myAvailabilityJson()),
      );
    LawyerConsultationsStub(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson(role: 'lawyer'));
  });

  Future<void> open(WidgetTester tester, String location) async {
    await pumpTestApp(tester, backend, store, height: 2400);
    ProviderScope.containerOf(tester.element(find.byType(Scaffold).first))
        .read(routerProvider)
        .push(location);
    await tester.pumpAndSettle();
  }

  Future<void> tapKey(WidgetTester tester, String key) async {
    await tester.ensureVisible(find.byKey(Key(key)));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  Future<void> type(WidgetTester tester, String key, String text) async {
    await tester.ensureVisible(find.byKey(Key(key)));
    await tester.enterText(find.byKey(Key(key)), text);
    await tester.pump();
  }

  group('services', () {
    testWidgets('the overview shortcut opens the list with the rules', (
      tester,
    ) async {
      await pumpTestApp(tester, backend, store, height: 2400);
      await tester.tap(find.text('Services').last);
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('service.1')), findsOneWidget);
      expect(find.text('Land title check'), findsOneWidget);
      expect(find.text('₫280,000'), findsOneWidget);
      expect(find.text('30 min'), findsOneWidget);
      expect(find.text('Scheduled'), findsOneWidget);
      expect(find.text('Instant'), findsOneWidget);
      expect(
        find.textContaining('Prices from ₫50,000 to ₫10,000,000'),
        findsOneWidget,
      );
    });

    testWidgets('switches a service off', (tester) async {
      backend.on(
        'PATCH /lawyers/me/services/1',
        (_) => FakeResponse.ok(
          myServicesJson(services: [myServiceJson(isActive: false)]),
        ),
      );
      await open(tester, Routes.lawyerServices);

      await tapKey(tester, 'service.1.toggle');
      expect(backend.requestsTo('PATCH /lawyers/me/services/1').single.data, {
        'isActive': false,
      });
      expect(find.text('Switched off'), findsOneWidget);
    });

    testWidgets('a booked service cannot be deleted', (tester) async {
      backend.on(
        'DELETE /lawyers/me/services/1',
        (_) => FakeResponse.error(409, 'This service has bookings.'),
      );
      await open(tester, Routes.lawyerServices);

      await tapKey(tester, 'service.1.delete');
      expect(find.text('Delete this service?'), findsOneWidget);
      await tapKey(tester, 'dialog.confirm');
      expect(backend.requestsTo('DELETE /lawyers/me/services/1'), hasLength(1));
      expect(find.text('This service has bookings.'), findsOneWidget);
      expect(find.byKey(const Key('service.1')), findsOneWidget);
    });

    testWidgets('deletes a service nobody booked', (tester) async {
      backend.on(
        'DELETE /lawyers/me/services/1',
        (_) => FakeResponse.ok(myServicesJson(services: const [])),
      );
      await open(tester, Routes.lawyerServices);

      await tapKey(tester, 'service.1.delete');
      await tapKey(tester, 'dialog.confirm');
      expect(find.byKey(const Key('service.1')), findsNothing);
      expect(
        find.text(
          'You have no services yet. Add at least one so clients can '
          'book you.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('adds a service, checking it like the web', (tester) async {
      backend.on(
        'POST /lawyers/me/services',
        (_) => FakeResponse.ok(
          myServicesJson(
            services: [
              myServiceJson(),
              myServiceJson(id: 2, name: 'Inheritance'),
            ],
          ),
        ),
      );
      await open(tester, Routes.lawyerServices);
      await tapKey(tester, 'services.add');
      expect(find.text('Add a service'), findsOneWidget);

      await tapKey(tester, 'serviceForm.save');
      // Right above the Save button, not at the top of the form.
      expect(
        find.descendant(
          of: find.byKey(const Key('serviceForm.error')),
          matching: find.text(
            'Please enter a name, pick a practice area and enter a price.',
          ),
        ),
        findsOneWidget,
      );

      await type(tester, 'serviceForm.name', '  Inheritance  ');
      await tapKey(tester, 'serviceForm.area.1');
      await type(tester, 'serviceForm.price', '30000');
      await tapKey(tester, 'serviceForm.save');
      expect(
        find.text('The price must be from ₫50,000 to ₫10,000,000.'),
        findsOneWidget,
      );

      await type(tester, 'serviceForm.price', '300000');
      expect(
        find.text('You receive about ₫270,000 after the 10% platform fee'),
        findsOneWidget,
      );
      // Neither way to book.
      await tapKey(tester, 'serviceForm.scheduled');
      await tapKey(tester, 'serviceForm.save');
      expect(find.text('Pick at least one way to book.'), findsOneWidget);

      await tapKey(tester, 'serviceForm.instant');
      await tapKey(tester, 'serviceForm.call');
      await tapKey(tester, 'serviceForm.duration.90');
      await tapKey(tester, 'serviceForm.save');
      expect(backend.requestsTo('POST /lawyers/me/services').single.data, {
        'practiceAreaId': 1,
        'name': 'Inheritance',
        'description': null,
        'allowsCall': true,
        'durationMinutes': 90,
        'price': 300000,
        'allowScheduled': false,
        'allowInstant': true,
      });
      // Back on the list, with the new one.
      expect(find.byKey(const Key('service.2')), findsOneWidget);
    });

    testWidgets('edits a service from what it is', (tester) async {
      backend.on(
        'PATCH /lawyers/me/services/1',
        (_) => FakeResponse.ok(
          myServicesJson(services: [myServiceJson(price: 350000)]),
        ),
      );
      await open(tester, Routes.lawyerServices);
      await tapKey(tester, 'service.1.edit');

      expect(find.text('Edit service'), findsOneWidget);
      expect(find.text('Land title check'), findsOneWidget);
      expect(find.text('280000'), findsOneWidget);
      await type(tester, 'serviceForm.price', '350000');
      await tapKey(tester, 'serviceForm.save');
      expect(backend.requestsTo('PATCH /lawyers/me/services/1').single.data, {
        'practiceAreaId': 4,
        'name': 'Land title check',
        'description': 'Documents and boundaries.',
        'allowsCall': false,
        'durationMinutes': 30,
        'price': 350000,
        'allowScheduled': true,
        'allowInstant': true,
      });
      expect(find.text('₫350,000'), findsOneWidget);
    });

    testWidgets('without a practice area nothing can be added', (tester) async {
      backend.on(
        'GET /lawyers/me/services',
        (_) => FakeResponse.ok(
          myServicesJson(services: const [], areas: const [], isListed: false),
        ),
      );
      await open(tester, Routes.lawyerServices);

      expect(find.byKey(const Key('services.noAreas')), findsOneWidget);
      expect(
        find.textContaining("Your profile isn't approved yet"),
        findsOneWidget,
      );
      await tester.tap(find.byKey(const Key('services.add')));
      await tester.pumpAndSettle();
      expect(find.text('Add a service'), findsNothing);
    });
  });

  group('open hours', () {
    final now = DateTime.now();
    final tomorrow = DateTime(now.year, now.month, now.day + 1);
    final dayAfter = DateTime(now.year, now.month, now.day + 2);

    // Taps a day of the month calendar, turning to the next month first
    // when the day falls in it (near the end of a month).
    Future<void> tapDay(WidgetTester tester, DateTime day) async {
      final key = Key('openDays.${dayKey(day)}');
      if (find.byKey(key).evaluate().isEmpty) {
        await tapKey(tester, 'openDays.next');
      }
      await tapKey(tester, 'openDays.${dayKey(day)}');
    }

    testWidgets('opens the same hours on several days', (tester) async {
      backend.on(
        'POST /lawyers/me/availabilities',
        (_) => FakeResponse.ok(
          myAvailabilityJson(
            windows: [
              windowJson(
                id: 7,
                start: tomorrow.add(const Duration(hours: 9)),
                end: tomorrow.add(const Duration(hours: 12)),
              ),
              windowJson(
                id: 8,
                start: dayAfter.add(const Duration(hours: 9)),
                end: dayAfter.add(const Duration(hours: 12)),
              ),
            ],
          ),
        ),
      );
      await open(tester, Routes.lawyerSchedule);
      expect(
        find.text("You haven't opened any hours in the next 14 days."),
        findsOneWidget,
      );

      await tapKey(tester, 'schedule.submit');
      expect(find.text('Pick at least one day.'), findsOneWidget);

      await tapDay(tester, dayAfter);
      await tapDay(tester, tomorrow);
      expect(find.text('Open on 2 days'), findsOneWidget);
      await tapKey(tester, 'schedule.from');
      await tapKey(tester, 'timeSelect.09:00');
      await tapKey(tester, 'schedule.submit');

      expect(
        backend.requestsTo('POST /lawyers/me/availabilities').single.data,
        {
          'windows': [
            for (final day in [tomorrow, dayAfter])
              {
                'startAt': day
                    .add(const Duration(hours: 9))
                    .toUtc()
                    .toIso8601String(),
                'endAt': day
                    .add(const Duration(hours: 12))
                    .toUtc()
                    .toIso8601String(),
              },
          ],
        },
      );
      expect(find.text('Opened hours on 2 day(s).'), findsOneWidget);
      expect(find.byKey(const Key('openWindow.7')), findsOneWidget);
      expect(find.text('09:00 – 12:00'), findsNWidgets(2));
    });

    testWidgets('Mon – Fri picks the weekdays of the horizon', (tester) async {
      await open(tester, Routes.lawyerSchedule);
      await tapKey(tester, 'schedule.weekdays');
      final weekdays = [
        for (var i = 0; i < 14; i++) DateTime(now.year, now.month, now.day + i),
      ].where((day) => day.weekday <= DateTime.friday).length;
      expect(find.text('Open on $weekdays days'), findsOneWidget);
      await tapKey(tester, 'schedule.clear');
      expect(find.text('Open hours'), findsWidgets);
    });

    testWidgets('the calendar shows whole months, only the horizon picks', (
      tester,
    ) async {
      await open(tester, Routes.lawyerSchedule);
      final title = DateFormat.yMMMM('en').format(now);
      expect(find.text(title), findsOneWidget);
      // The month the horizon starts in: nothing before it.
      final prev = tester.widget<IconButton>(
        find.descendant(
          of: find.byKey(const Key('openDays.prev')),
          matching: find.byType(IconButton),
        ),
      );
      expect(prev.onPressed, isNull);
      // Every day of the month is drawn; a past one can't be picked.
      final first = DateTime(now.year, now.month);
      expect(find.byKey(Key('openDays.${dayKey(first)}')), findsOneWidget);
      if (now.day > 1) {
        await tester.tap(find.byKey(Key('openDays.${dayKey(first)}')));
        await tester.pumpAndSettle();
        expect(find.text('Open on 2 days'), findsNothing);
        expect(find.text('Open hours'), findsWidgets);
      }
      // 14 days always reach into the next month only near its end.
      final last = DateTime(now.year, now.month, now.day + 13);
      if (last.month != now.month) {
        await tapKey(tester, 'openDays.next');
        expect(find.text(DateFormat.yMMMM('en').format(last)), findsOneWidget);
      }
    });

    testWidgets('removes hours nobody booked', (tester) async {
      final free = windowJson(
        id: 7,
        start: tomorrow.add(const Duration(hours: 8)),
        end: tomorrow.add(const Duration(hours: 12)),
      );
      backend
        ..on(
          'GET /lawyers/me/availabilities',
          (_) => FakeResponse.ok(myAvailabilityJson(windows: [free])),
        )
        ..on(
          'DELETE /lawyers/me/availabilities/7',
          (_) => FakeResponse.ok(myAvailabilityJson()),
        );
      await open(tester, Routes.lawyerSchedule);

      expect(find.text('08:00 – 12:00'), findsOneWidget);
      await tapKey(tester, 'openWindow.7.delete');
      expect(
        backend.requestsTo('DELETE /lawyers/me/availabilities/7'),
        hasLength(1),
      );
      expect(find.byKey(const Key('openWindow.7')), findsNothing);
    });

    testWidgets('closing booked hours takes the bookings back with a reason', (
      tester,
    ) async {
      final booked = windowJson(
        id: 7,
        start: tomorrow.add(const Duration(hours: 8)),
        end: tomorrow.add(const Duration(hours: 12)),
        booked: [
          windowBookingJson(start: tomorrow.add(const Duration(hours: 9))),
          windowBookingJson(
            slug: 'b-2',
            status: 'requested',
            start: tomorrow.add(const Duration(hours: 10)),
          ),
        ],
      );
      backend
        ..on(
          'GET /lawyers/me/availabilities',
          (_) => FakeResponse.ok(myAvailabilityJson(windows: [booked])),
        )
        ..on(
          'POST /lawyers/me/availabilities/7/force-delete',
          (_) => FakeResponse.ok(myAvailabilityJson()),
        );
      await open(tester, Routes.lawyerSchedule);

      expect(find.text('2 booked'), findsOneWidget);
      await tapKey(tester, 'openWindow.7.delete');
      expect(find.text('Remove hours that have bookings'), findsOneWidget);
      expect(find.text('09:00 – 09:30'), findsOneWidget);
      expect(find.text('Awaiting confirmation'), findsOneWidget);

      await tapKey(tester, 'forceDelete.confirm');
      expect(find.text('Please tell the client why'), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('consultation.reason')),
        'Hospital',
      );
      await tapKey(tester, 'forceDelete.confirm');
      expect(
        backend
            .requestsTo('POST /lawyers/me/availabilities/7/force-delete')
            .single
            .data,
        {'reason': 'Hospital'},
      );
      expect(
        find.text(
          'Hours removed and 2 booking(s) cancelled; the clients have been '
          'refunded.',
        ),
        findsOneWidget,
      );
    });

    testWidgets('hours with a booking that can no longer go stay', (
      tester,
    ) async {
      final locked = windowJson(
        id: 7,
        start: tomorrow.add(const Duration(hours: 8)),
        end: tomorrow.add(const Duration(hours: 12)),
        booked: [
          windowBookingJson(
            start: tomorrow.add(const Duration(hours: 8)),
            withdrawable: false,
          ),
        ],
      );
      backend.on(
        'GET /lawyers/me/availabilities',
        (_) => FakeResponse.ok(myAvailabilityJson(windows: [locked])),
      );
      await open(tester, Routes.lawyerSchedule);

      await tapKey(tester, 'openWindow.7.delete');
      expect(find.text('Can no longer be cancelled'), findsOneWidget);
      expect(find.byKey(const Key('forceDelete.locked')), findsOneWidget);
      await tester.enterText(
        find.byKey(const Key('consultation.reason')),
        'Hospital',
      );
      await tapKey(tester, 'forceDelete.confirm');
      expect(
        backend.requestsTo('POST /lawyers/me/availabilities/7/force-delete'),
        isEmpty,
      );
    });
  });
}
