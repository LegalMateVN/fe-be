import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/widgets/call/call_round_button.dart';
import 'package:legalmate/widgets/ui/app_search_bar.dart';
import 'package:legalmate/widgets/ui/app_text_field.dart';
import 'package:permission_handler/permission_handler.dart';

import 'harness.dart';

// The screenshots of the app's user guide (Account → Hướng dẫn sử dụng,
// models/guide.dart), taken on a phone against the local backend with the
// demo data. Each marks the places its step's sentence numbers
// (l10n/guide_texts.dart) with a red box and the same number, then the
// driver saves it as build/screenshots/guide-<topic>-<step>.png;
// tool/guide_capture.py runs this and turns them into assets/guide/*.jpg.
//
// The consultations it shows are the ones the web guide's capture booked
// (frontend/guide-capture/scenario.ts), passed in by tool/guide_capture.py.
const _lawyerSlug = String.fromEnvironment('GUIDE_LAWYER');
const _completed = String.fromEnvironment('GUIDE_COMPLETED');
const _inProgress = String.fromEnvironment('GUIDE_IN_PROGRESS');
const _requested = String.fromEnvironment('GUIDE_REQUESTED');
const _conversation = String.fromEnvironment('GUIDE_CONVERSATION');
// Comma-separated sections to take (account, assistant, wallet, lawyers,
// booking, consultations, lawyer-signup, lawyer); empty takes them all.
const _only = String.fromEnvironment('GUIDE_ONLY');
bool _want(String section) =>
    _only.isEmpty || _only.split(',').contains(section);
const _apiBase = String.fromEnvironment(
  'API_BASE_URL',
  defaultValue: 'http://localhost:3000',
);

void main() {
  final harness = Harness(
    IntegrationTestWidgetsFlutterBinding.ensureInitialized(),
  );
  setUp(harness.resetPerTest);
  // The call step needs the microphone. Asked before the first shot: the
  // system's prompt pauses the app, and a shot taken after that pause can
  // come back as the frame before it. tool/guide_capture.py taps "Allow".
  setUpAll(() async {
    await Permission.microphone.request();
  });

  Finder byKeyPrefix(String prefix) => find.byWidgetPredicate(
    (widget) =>
        widget.key is ValueKey<String> &&
        (widget.key! as ValueKey<String>).value.startsWith(prefix),
  );

  // The option of a segmented control (AppSegmented) with this label.
  Finder segment(String label) => find
      .ancestor(
        of: find.textContaining(label, findRichText: true),
        matching: byKeyPrefix('segment.'),
      )
      .first;

  // A `.first` finder throws when nothing matches; this just says no.
  bool found(Finder finder) {
    try {
      return finder.evaluate().isNotEmpty;
    } on StateError {
      return false;
    } on RangeError {
      // An `.at(n)` past what the lazy list has built yet.
      return false;
    }
  }

  Future<void> waitFor(
    WidgetTester tester,
    Finder finder, {
    Duration timeout = const Duration(seconds: 30),
  }) async {
    await harness.pumpUntil(tester, () => found(finder), timeout: timeout);
    // Still missing: it may be further down a lazily built list.
    final scrollable = find.byType(Scrollable);
    if (!found(finder) && scrollable.evaluate().isNotEmpty) {
      try {
        await tester.scrollUntilVisible(
          finder,
          250,
          scrollable: scrollable.first,
          maxScrolls: 30,
        );
        await harness.settle(tester);
      } on Object catch (_) {
        // Reported by the expectation below.
      }
    }
    if (!found(finder)) {
      fail('not found: ${finder.describeMatch(Plurality.zero)}');
    }
  }

  // Boxes each mark (one finder, or several boxed together) in red with its
  // number, takes the shot, removes the boxes. The first mark is scrolled
  // to the top, or [top] when the marks above it should show too.
  Future<void> shot(
    WidgetTester tester,
    String name,
    List<Object> marks, {
    Finder? top,
    bool scroll = true,
  }) async {
    List<Finder> parts(Object mark) =>
        mark is Finder ? [mark] : (mark as List<Finder>);
    for (final mark in marks) {
      for (final finder in parts(mark)) {
        await waitFor(tester, finder);
      }
    }
    if (scroll && (top != null || marks.isNotEmpty)) {
      await tester.ensureVisible(top ?? parts(marks.first).first.first);
      await harness.settle(tester);
    }
    // A text field's key is on the text it holds: its box is the whole
    // field, label, icon and border included.
    Rect box(Finder finder) {
      final field = find.ancestor(
        of: finder.first,
        matching: find.byType(AppTextField),
      );
      if (!found(field)) {
        final search = find.ancestor(
          of: finder.first,
          matching: find.byType(AppSearchBar),
        );
        return tester.getRect(found(search) ? search.first : finder.first);
      }
      return tester.getRect(
        find
            .descendant(
              of: field.first,
              matching: find.byType(AnimatedContainer),
            )
            .first,
      );
    }

    List<Rect> measure() => [
      for (final mark in marks)
        parts(mark).map(box).reduce((a, b) => a.expandToInclude(b)),
    ];
    // A page still sliding in (a route's transition, a list settling)
    // would leave the boxes where its widgets were a moment ago: measured
    // again until two frames apart agree.
    var rects = measure();
    for (var i = 0; i < 30; i++) {
      await tester.pump(const Duration(milliseconds: 100));
      final again = measure();
      if (listEquals(again, rects)) break;
      rects = again;
    }
    final overlay = tester.state<OverlayState>(find.byType(Overlay).first);
    final entry = OverlayEntry(
      builder: (_) => IgnorePointer(
        child: Stack(
          children: [
            for (final (index, rect) in rects.indexed) ...[
              Positioned.fromRect(
                rect: rect.inflate(4),
                child: DecoratedBox(
                  decoration: BoxDecoration(
                    border: Border.all(
                      color: const Color(0xFFDC2626),
                      width: 3,
                    ),
                    borderRadius: BorderRadius.circular(10),
                  ),
                ),
              ),
              Positioned(
                left: (rect.left - 15).clamp(2, double.infinity),
                top: (rect.top - 15).clamp(2, double.infinity),
                child: Container(
                  width: 24,
                  height: 24,
                  alignment: Alignment.center,
                  decoration: const BoxDecoration(
                    color: Color(0xFFDC2626),
                    shape: BoxShape.circle,
                  ),
                  child: Text(
                    '${index + 1}',
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      decoration: TextDecoration.none,
                    ),
                  ),
                ),
              ),
            ],
          ],
        ),
      ),
    );
    overlay.insert(entry);
    // One frame is not always on screen yet when the shot is taken.
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 200));
    await harness.screenshot(tester, 'guide-$name');
    entry.remove();
    await tester.pump();
  }

  // A tab of the shell is gone to; any other page is pushed over it.
  const tabs = {
    Routes.account,
    Routes.assistant,
    Routes.lawyers,
    Routes.consultations,
    Routes.lawyerConsultations,
    Routes.lawyerEarnings,
  };
  Future<void> open(WidgetTester tester, String location, Finder ready) async {
    if (tabs.contains(location)) {
      harness.container.read(routerProvider).go(location);
      await harness.settle(tester);
    } else {
      await harness.push(tester, location);
    }
    await waitFor(tester, ready);
  }

  Future<void> fill(WidgetTester tester, String key, String text) async {
    // The field may be further down a long form: scrolled to first.
    await waitFor(tester, find.byKey(Key(key)));
    await tester.ensureVisible(find.byKey(Key(key)));
    await harness.settle(tester);
    final field = find.descendant(
      of: find.byKey(Key(key)),
      matching: find.byType(EditableText),
      matchRoot: true,
    );
    await tester.enterText(field.first, text);
    await tester.pump();
  }

  testWidgets('account', skip: !_want('account'), (tester) async {
    await harness.start(tester);
    await open(tester, Routes.register, find.byKey(const Key('register.name')));
    final email =
        'an.nguyen.guide${DateTime.now().millisecondsSinceEpoch % 100000}@example.com';
    await fill(tester, 'register.name', 'Nguyễn Văn An');
    await fill(tester, 'register.email', email);
    await fill(tester, 'register.phone', '0912345678');
    await fill(tester, 'register.password', 'StrongPassword123@');
    await fill(tester, 'register.confirmPassword', 'StrongPassword123@');
    FocusManager.instance.primaryFocus?.unfocus();
    // The date of birth comes from a picker: its default date is fine.
    final dateOfBirth = find.byKey(const Key('register.dateOfBirth'));
    final picker = find.byType(DatePickerDialog);
    await tester.ensureVisible(dateOfBirth);
    await harness.settle(tester);
    await tester.tap(dateOfBirth);
    await harness.settle(tester);
    // The keyboard closing can swallow the first tap.
    if (!found(picker)) {
      await tester.tap(dateOfBirth);
      await harness.settle(tester);
    }
    await waitFor(tester, picker);
    await tester.tap(
      find.descendant(of: picker, matching: find.byType(TextButton)).last,
    );
    await harness.settle(tester);
    final agree = find.byType(Checkbox);
    await tester.ensureVisible(agree);
    await tester.tap(agree);
    await harness.settle(tester);
    // The form is longer than the screen: two shots, top and bottom.
    await shot(tester, 'account-1', [
      find.byKey(const Key('google.continue')),
      [
        find.byKey(const Key('register.name')),
        find.byKey(const Key('register.dateOfBirth')),
      ],
    ]);
    await shot(tester, 'account-2', [
      [
        find.byKey(const Key('register.password')),
        find.byKey(const Key('register.confirmPassword')),
      ],
      agree,
      find.byKey(const Key('register.submit')),
    ]);
    await tester.tap(find.byKey(const Key('register.submit')));
    final resend = find.textContaining('Gửi lại');
    await waitFor(tester, resend);
    await shot(tester, 'account-3', [resend]);
    await _deleteUser(email);

    await open(tester, Routes.login, find.byKey(const Key('login.email')));
    await shot(tester, 'account-4', [
      [
        find.byKey(const Key('login.email')),
        find.byKey(const Key('login.password')),
      ],
      find.textContaining('Quên mật khẩu'),
      find.byKey(const Key('google.continue')),
    ]);
  });

  testWidgets('client topics', (tester) async {
    await harness.start(tester, email: demoClient);

    if (_want('account')) {
      // How the account signs in: the demo client has a password, no Google.
      await open(
        tester,
        Routes.account,
        find.byKey(const Key('account.google')),
      );
      await shot(tester, 'account-5', [
        find.byKey(const Key('account.google')),
      ]);
    }

    if (_want('assistant')) {
      // Assistant.
      await open(
        tester,
        Routes.assistant,
        find.byKey(const Key('assistant.input')),
      );
      await shot(tester, 'assistant-1', [
        find.text('Trợ lý AI').last,
        // The whole box, not just the text in it.
        find.byKey(const Key('assistant.inputBox')),
        find.byKey(const Key('assistant.attach')),
      ]);
      await tester.tap(find.byKey(const Key('assistant.history')));
      await harness.settle(tester);
      // The newest conversation: the question with citations the web
      // guide's capture just asked (its title is the model's own wording).
      final session = find.byWidgetPredicate(
        (widget) =>
            widget.key is ValueKey<String> &&
            RegExp(r'^session\.\d+$')
                .hasMatch((widget.key! as ValueKey<String>).value),
      );
      await waitFor(tester, session);
      await tester.tap(session.first);
      final citation = byKeyPrefix('citation.');
      await waitFor(tester, citation, timeout: const Duration(seconds: 60));
      await shot(tester, 'assistant-2', [
        citation.first,
        find.byKey(const Key('assistant.history')),
      ]);
      await shot(tester, 'assistant-3', [
        [byKeyPrefix('answer.copy.').last, byKeyPrefix('answer.more.').last],
      ]);
    }

    if (_want('wallet')) {
      // Wallet.
      await open(tester, Routes.wallet, find.byKey(const Key('wallet.topup')));
      await shot(tester, 'topup-1', [find.byKey(const Key('wallet.topup'))]);
      await shot(tester, 'topup-3', [
        find.byKey(const Key('wallet.balance')),
        byKeyPrefix('transaction.').first,
      ]);
      await shot(tester, 'withdraw-1', [
        find.byKey(const Key('wallet.withdraw')),
      ]);
      await open(
        tester,
        Routes.walletTopup,
        find.byKey(const Key('topup.amount')),
      );
      await fill(tester, 'topup.amount', '500000');
      FocusManager.instance.primaryFocus?.unfocus();
      await harness.settle(tester);
      // The field was scrolled up out of the keyboard's way (on an iPhone
      // the methods above it went out of the list): back to the top.
      await tester.drag(
        find.byKey(const Key('topup.amount')),
        const Offset(0, 2000),
      );
      await harness.settle(tester);
      await shot(tester, 'topup-2', [
        [
          byKeyPrefix('topup.provider.').first,
          byKeyPrefix('topup.provider.').last,
        ],
        find.byKey(const Key('topup.amount')),
        find.byKey(const Key('topup.submit')),
      ]);
      await open(
        tester,
        Routes.withdraw,
        find.byKey(const Key('withdraw.amount')),
      );
      await shot(tester, 'withdraw-2', [
        find.byKey(const Key('withdraw.account')),
        find.byKey(const Key('withdraw.amount')),
      ]);
    }

    if (_want('lawyers')) {
      // Lawyers.
      await open(
        tester,
        Routes.lawyers,
        find.byKey(const Key('lawyers.search')),
      );
      await waitFor(tester, byKeyPrefix('lawyer.'));
      await shot(tester, 'find-lawyer-1', [
        [
          find.byKey(const Key('lawyers.search')),
          find.byKey(const Key('lawyers.filters')),
        ],
        find.byKey(const Key('lawyer.$_lawyerSlug')),
      ]);
      await shot(tester, 'instant-1', [
        find.byKey(const Key('lawyers.chip.now')),
      ]);
      await open(
        tester,
        Routes.lawyerProfile(_lawyerSlug),
        find.byKey(const Key('profile.book')),
      );
      // The services, whole cards: as many as fit above the booking bar.
      final services = find.byWidgetPredicate(
        (widget) => widget.runtimeType.toString() == 'ServiceCard',
      );
      await waitFor(tester, services);
      // The section's title at the top, clear of the floating back button.
      await tester.ensureVisible(find.text('Dịch vụ tư vấn & chi phí').first);
      await harness.settle(tester);
      await tester.drag(find.byType(Scrollable).first, const Offset(0, 120));
      await harness.settle(tester);
      final barTop = tester.getRect(find.byKey(const Key('profile.book'))).top;
      final shown = [
        for (var i = 0; i < services.evaluate().length; i++)
          if (tester.getRect(services.at(i)).bottom < barTop - 16)
            services.at(i),
      ];
      await shot(tester, 'find-lawyer-2', [shown], scroll: false);
    }

    if (_want('booking')) {
      // Booking.
      await open(
        tester,
        Routes.booking(_lawyerSlug),
        byKeyPrefix('booking.service.'),
      );
      // A long screen: two shots, the top (mode, service) then the times.
      await shot(tester, 'booking-1', [
        segment('Đặt lịch hẹn'),
        byKeyPrefix('booking.service.').first,
      ]);
      await waitFor(tester, byKeyPrefix('booking.slot.'));
      // Built but still below the screen's edge on the iPhone: scrolled to
      // first, or the tap lands nowhere.
      await tester.ensureVisible(byKeyPrefix('booking.slot.').first);
      await harness.settle(tester);
      await tester.tap(byKeyPrefix('booking.slot.').first);
      await harness.settle(tester);
      await shot(tester, 'booking-2', [byKeyPrefix('booking.slot.').first]);
      await fill(
        tester,
        'booking.problem',
        'Tôi cần tư vấn về tranh chấp ranh giới đất với nhà bên cạnh.',
      );
      FocusManager.instance.primaryFocus?.unfocus();
      await harness.settle(tester);
      await tester.ensureVisible(find.byKey(const Key('booking.submit')));
      await tester.tap(find.byKey(const Key('booking.submit')));
      await waitFor(tester, find.byKey(const Key('booking.confirm')));
      await harness.settle(tester);
      await shot(tester, 'booking-3', [
        find.byKey(const Key('booking.confirm')),
      ]);
      await tester.tapAt(const Offset(20, 80));
      await harness.settle(tester);
      await tester.fling(
        find.byType(Scrollable).first,
        const Offset(0, 3000),
        4000,
      );
      await harness.settle(tester);
      await tester.tap(
        find.textContaining('Tư vấn ngay', findRichText: true).first,
      );
      await harness.settle(tester);
      await shot(tester, 'instant-2', [segment('Tư vấn ngay')]);
    }

    if (_want('consultations')) {
      // Consultations.
      await open(
        tester,
        Routes.consultations,
        find.byKey(const Key('consultations.list')),
      );
      await shot(tester, 'booking-4', [
        find.byKey(const Key('consultations.tab.upcoming')),
      ]);
      await tester.tap(find.byKey(const Key('consultations.tab.in_progress')));
      await waitFor(tester, find.byKey(const Key('consultation.$_inProgress')));
      await shot(tester, 'during-1', [
        find.byKey(const Key('consultations.tab.in_progress')),
      ]);
      await open(
        tester,
        Routes.consultation(_inProgress),
        find.byKey(const Key('consultation.openChat')),
      );
      // The lawyer has not written in the consultation's time yet: the
      // absence card the step mentions is up.
      await shot(tester, 'during-2', [
        find.byKey(const Key('consultation.openChat')),
        find.byKey(const Key('consultation.absence')),
      ], top: find.byKey(const Key('consultation.absence')));
      await open(
        tester,
        Routes.conversation(_conversation),
        find.byKey(const Key('chat.input')),
      );
      // The voice panel open, as the step describes it.
      await tester.tap(find.byKey(const Key('chat.voice')));
      await harness.settle(tester);
      await shot(tester, 'during-3', [
        [
          find.byKey(const Key('chat.attach')),
          find.byKey(const Key('chat.emoji')),
        ],
        find.byKey(const Key('chat.voice')),
        [
          find.byKey(const Key('chat.voiceMode.recording')),
          find.byKey(const Key('chat.voiceMode.dictation')),
        ],
      ]);
      // A call: the buttons, then the call screen ringing the lawyer (a
      // real Agora call, hung up right after the shot). The microphone
      // prompt it may raise is answered from outside by
      // tool/guide_capture.py.
      await tester.tap(find.byKey(const Key('chat.voice')));
      await harness.settle(tester);
      await shot(tester, 'during-4', [
        [
          find.byKey(const Key('call.start')),
          find.byKey(const Key('call.startVideo')),
        ],
      ]);
      await tester.tap(find.byKey(const Key('call.start')));
      final hangUp = find.byKey(const Key('call.hangUp'));
      await waitFor(tester, hangUp);
      await harness.pumpUntil(
        tester,
        () =>
            tester
                .widget<CallRoundButton>(find.byKey(const Key('call.mute')))
                .onPressed !=
            null,
        timeout: const Duration(seconds: 30),
      );
      await harness.settle(tester);
      await shot(tester, 'during-5', [
        find.byKey(const Key('call.status')),
        [
          find.byKey(const Key('call.mute')),
          find.byKey(const Key('call.speaker')),
        ],
        hangUp,
      ]);
      await tester.tap(hangUp);
      await harness.settle(tester);

      await open(
        tester,
        Routes.consultation(_completed),
        find.byKey(const Key('consultation.outcome')),
      );
      await shot(tester, 'after-1', [
        find.byKey(const Key('consultation.outcome')),
      ]);
      await shot(tester, 'after-2', [
        find.byKey(const Key('consultation.invoices')),
      ]);
      // The invoice's PDF screen is a native view Flutter can't capture:
      // the invoices step says where its share button is instead.
      // Review and dispute don't fit one screen: a shot each.
      await shot(tester, 'after-3', [
        find.byKey(const Key('consultation.review')),
      ]);
      await shot(tester, 'after-4', [
        find.byKey(const Key('consultation.dispute')),
      ]);
    }
  });

  testWidgets('lawyer signup', skip: !_want('lawyer-signup'), (tester) async {
    await harness.start(tester);
    await open(tester, Routes.register, find.byKey(const Key('register.name')));
    final role = find.byWidgetPredicate(
      (widget) => widget.runtimeType.toString().startsWith('AppSegmented'),
    );
    await tester.tap(find.text('Luật sư').first);
    await harness.settle(tester);
    // The form is longer than the screen: two shots, top and bottom.
    await shot(tester, 'lawyer-signup-1', [
      role,
      [
        find.byKey(const Key('register.name')),
        find.byKey(const Key('register.dateOfBirth')),
      ],
    ]);
    await shot(tester, 'lawyer-signup-2', [
      [
        find.byKey(const Key('register.password')),
        find.byKey(const Key('register.confirmPassword')),
      ],
      find.byType(Checkbox),
      find.byKey(const Key('register.submit')),
    ]);
  });

  testWidgets('lawyer topics', skip: !_want('lawyer'), (tester) async {
    await harness.start(tester, email: demoLawyer);

    await open(
      tester,
      Routes.lawyerPractice,
      find.byKey(const Key('practice.list')),
    );
    await shot(tester, 'lawyer-signup-3', [find.text('Hồ sơ hành nghề').first]);
    final documents = find.textContaining('Giấy tờ');
    await tester.scrollUntilVisible(
      documents.first,
      300,
      scrollable: find
          .descendant(
            of: find.byKey(const Key('practice.list')),
            matching: find.byType(Scrollable),
          )
          .first,
    );
    await harness.settle(tester);
    await shot(tester, 'lawyer-signup-4', [
      find
          .ancestor(
            of: documents.first,
            matching: find.byWidgetPredicate(
              (widget) =>
                  widget.runtimeType.toString() == 'PracticeDocumentsCard',
            ),
          )
          .first,
    ]);
    // An approved profile changes only through an update request.
    await waitFor(tester, find.byKey(const Key('credential.start')));
    await shot(tester, 'lawyer-signup-5', [
      find.byKey(const Key('credential.start')),
    ]);

    await open(
      tester,
      Routes.lawyerServices,
      find.byKey(const Key('services.add')),
    );
    await shot(tester, 'lawyer-services-1', [
      find.byKey(const Key('services.add')),
    ]);
    final calendar = find.byWidgetPredicate(
      (widget) => widget.runtimeType.toString() == 'OpenDaysCalendar',
    );
    await open(tester, Routes.lawyerSchedule, calendar);
    await shot(tester, 'lawyer-services-2', [
      calendar,
      [
        find.byKey(const Key('schedule.from')),
        find.byKey(const Key('schedule.submit')),
      ],
    ]);

    await open(
      tester,
      Routes.lawyerConsultations,
      find.byKey(const Key('lawyerConsultations.tab.requests')),
    );
    await shot(tester, 'lawyer-consultations-1', [
      [
        find.byKey(const Key('lawyerConsultations.tab.requests')),
        find.byKey(const Key('lawyerConsultations.tab.past')),
      ],
      find.byKey(const Key('lawyer.availableNow.switch')),
    ]);
    await open(
      tester,
      Routes.lawyerConsultation(_requested),
      find.byKey(const Key('lawyerConsultation.accept')),
    );
    await shot(tester, 'lawyer-consultations-2', [
      [
        find.byKey(const Key('lawyerConsultation.accept')),
        find.byKey(const Key('lawyerConsultation.reject')),
      ],
    ]);
    await open(
      tester,
      Routes.lawyerConsultation(_inProgress),
      find.byKey(const Key('lawyerConsultation.outcome')),
    );
    await shot(tester, 'lawyer-consultations-3', [
      find.byKey(const Key('lawyerConsultation.outcome')),
    ]);

    await open(
      tester,
      Routes.lawyerEarnings,
      find.byKey(const Key('earnings.summary')),
    );
    // The summary fills the screen: the rows below it get their own shot.
    await shot(tester, 'lawyer-earnings-1', [
      find.byKey(const Key('earnings.summary')),
    ]);
    // Two consultations' rows (not their status pills, keyed below them).
    final rows = find.byWidgetPredicate(
      (widget) =>
          widget.key is ValueKey<String> &&
          RegExp(r'^earnings\.row\.[^.]+$')
              .hasMatch((widget.key! as ValueKey<String>).value),
    );
    await tester.ensureVisible(rows.first);
    await harness.settle(tester);
    await shot(tester, 'lawyer-earnings-2', [
      [rows.at(0), rows.at(1)],
    ]);
    await open(
      tester,
      Routes.withdraw,
      find.byKey(const Key('withdraw.amount')),
    );
    await shot(tester, 'lawyer-earnings-3', [
      [
        find.byKey(const Key('withdraw.amount')),
        find.byKey(const Key('withdraw.submit')),
      ],
    ]);

    // The AI assistant: the floating button, the suggestions, an answer
    // from the lawyer's own data with its link (a real model call).
    // A tab of the lawyer area, where the bubble floats over the content.
    await open(
      tester,
      Routes.lawyerEarnings,
      find.byKey(const Key('lawyer.assistantBubble')),
    );
    await shot(tester, 'lawyer-assistant-1', [
      find.byKey(const Key('lawyer.assistantBubble')),
    ]);
    await open(
      tester,
      Routes.lawyerAssistant,
      find.byKey(const Key('lawyerAssistant.suggestion.0')),
    );
    await shot(tester, 'lawyer-assistant-2', [
      [
        find.byKey(const Key('lawyerAssistant.suggestion.0')),
        find.byKey(const Key('lawyerAssistant.suggestion.3')),
      ],
      find.byKey(const Key('assistant.inputBox')),
    ]);
    await tester.tap(find.byKey(const Key('lawyerAssistant.suggestion.0')));
    await waitFor(
      tester,
      find.byKey(const Key('answer.links')),
      timeout: const Duration(minutes: 2),
    );
    await harness.settle(tester);
    await shot(tester, 'lawyer-assistant-3', [
      find.byKey(const Key('answer.links')),
    ]);
  });
}

// The throwaway account the sign-up shot made: soft-deleted by the admin,
// as the web capture does.
Future<void> _deleteUser(String email) async {
  final client = HttpClient();
  Future<Map<String, dynamic>> call(
    String method,
    String path, {
    Object? body,
    String? token,
  }) async {
    final request = await client.openUrl(method, Uri.parse('$_apiBase$path'));
    request.headers.contentType = ContentType.json;
    if (token != null) request.headers.set('Authorization', 'Bearer $token');
    if (body != null) request.add(utf8.encode(jsonEncode(body)));
    final response = await request.close();
    final text = await utf8.decodeStream(response);
    return text.isEmpty ? {} : jsonDecode(text) as Map<String, dynamic>;
  }

  try {
    final login = await call(
      'POST',
      '/auth/login',
      body: {'email': 'admin@gmail.com', 'password': 'admin'},
    );
    final token = (login['data'] as Map)['access_token'] as String;
    final users = await call(
      'GET',
      '/users?search=${Uri.encodeComponent(email)}&limit=5',
      token: token,
    );
    for (final user in users['data'] as List) {
      if ((user as Map)['email'] == email) {
        await call('DELETE', '/users/${user['id']}', token: token);
      }
    }
  } finally {
    client.close();
  }
}
