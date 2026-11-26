import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:integration_test/integration_test.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';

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

  Finder byKeyPrefix(String prefix) => find.byWidgetPredicate(
    (widget) =>
        widget.key is ValueKey<String> &&
        (widget.key! as ValueKey<String>).value.startsWith(prefix),
  );

  // A `.first` finder throws when nothing matches; this just says no.
  bool found(Finder finder) {
    try {
      return finder.evaluate().isNotEmpty;
    } on StateError {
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
  // into view.
  Future<void> shot(
    WidgetTester tester,
    String name,
    List<Object> marks,
  ) async {
    List<Finder> parts(Object mark) =>
        mark is Finder ? [mark] : (mark as List<Finder>);
    for (final mark in marks) {
      for (final finder in parts(mark)) {
        await waitFor(tester, finder);
      }
    }
    if (marks.isNotEmpty) {
      await tester.ensureVisible(parts(marks.first).first.first);
      await harness.settle(tester);
    }
    final rects = [
      for (final mark in marks)
        parts(mark)
            .map((finder) => tester.getRect(finder.first))
            .reduce((a, b) => a.expandToInclude(b)),
    ];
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
    await tester.pump();
    await harness.screenshot(tester, 'guide-$name');
    entry.remove();
    await tester.pump();
  }

  // A tab of the shell is gone to; any other page is pushed over it.
  const tabs = {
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
    await tester.ensureVisible(find.byKey(const Key('register.dateOfBirth')));
    await tester.tap(find.byKey(const Key('register.dateOfBirth')));
    await harness.settle(tester);
    await tester.tap(find.byType(TextButton).last);
    await harness.settle(tester);
    final agree = find.byType(Checkbox);
    await tester.ensureVisible(agree);
    await tester.tap(agree);
    await harness.settle(tester);
    await shot(tester, 'account-1', [
      [
        find.byKey(const Key('register.name')),
        find.byKey(const Key('register.confirmPassword')),
      ],
      agree,
      find.byKey(const Key('register.submit')),
    ]);
    await tester.tap(find.byKey(const Key('register.submit')));
    final resend = find.textContaining('Gửi lại');
    await waitFor(tester, resend);
    await shot(tester, 'account-2', [resend]);
    await _deleteUser(email);

    await open(tester, Routes.login, find.byKey(const Key('login.email')));
    await shot(tester, 'account-3', [
      [
        find.byKey(const Key('login.email')),
        find.byKey(const Key('login.password')),
      ],
      find.textContaining('Quên mật khẩu'),
    ]);
  });

  testWidgets('client topics', (tester) async {
    await harness.start(tester, email: demoClient);

    if (_want('assistant')) {
      // Assistant.
      await open(
        tester,
        Routes.assistant,
        find.byKey(const Key('assistant.input')),
      );
      await shot(tester, 'assistant-1', [
        find.text('Trợ lý AI').last,
        find.byKey(const Key('assistant.input')),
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
      final firstService = find.textContaining('Hỏi nhanh về sổ đỏ');
      final lastService = find.textContaining('Tư vấn thừa kế, di chúc');
      await tester.scrollUntilVisible(
        lastService.first,
        300,
        scrollable: find.byType(Scrollable).first,
      );
      await harness.settle(tester);
      await shot(tester, 'find-lawyer-2', [
        [firstService.first, lastService.first],
      ]);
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
        find.textContaining('Đặt lịch hẹn', findRichText: true).first,
        byKeyPrefix('booking.service.').first,
      ]);
      await waitFor(tester, byKeyPrefix('booking.slot.'));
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
      await shot(tester, 'instant-2', [
        find.textContaining('Tư vấn ngay', findRichText: true).first,
      ]);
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
      await shot(tester, 'during-2', [
        find.byKey(const Key('consultation.openChat')),
      ]);
      await open(
        tester,
        Routes.conversation(_conversation),
        find.byKey(const Key('chat.input')),
      );
      await shot(tester, 'during-3', [
        [
          find.byKey(const Key('chat.attach')),
          find.byKey(const Key('chat.record')),
        ],
      ]);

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
      await shot(tester, 'after-3', [
        find.byKey(const Key('consultation.review')),
        find.byKey(const Key('consultation.dispute')),
      ]);
    }
  });

  testWidgets('lawyer signup', skip: !_want('lawyer-signup'), (tester) async {
    await harness.start(tester);
    await open(tester, Routes.register, find.byKey(const Key('register.name')));
    await tester.tap(find.text('Luật sư').first);
    await harness.settle(tester);
    final agree = find.byType(Checkbox);
    await tester.ensureVisible(agree);
    await harness.settle(tester);
    await shot(tester, 'lawyer-signup-1', [
      [
        find.byKey(const Key('register.name')),
        find.byKey(const Key('register.confirmPassword')),
      ],
      agree,
    ]);
  });

  testWidgets('lawyer topics', skip: !_want('lawyer'), (tester) async {
    await harness.start(tester, email: demoLawyer);

    await open(
      tester,
      Routes.lawyerPractice,
      find.byKey(const Key('practice.list')),
    );
    await shot(tester, 'lawyer-signup-2', [byKeyPrefix('practice.').first]);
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
    await shot(tester, 'lawyer-signup-3', [documents.first]);
    // An approved profile changes only through an update request.
    await waitFor(tester, find.byKey(const Key('credential.start')));
    await shot(tester, 'lawyer-signup-4', [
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
    await shot(tester, 'lawyer-earnings-1', [
      find.byKey(const Key('earnings.summary')),
      byKeyPrefix('earnings.row.').first,
    ]);
    await open(
      tester,
      Routes.withdraw,
      find.byKey(const Key('withdraw.amount')),
    );
    await shot(tester, 'lawyer-earnings-2', [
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
      find.byKey(const Key('assistant.input')),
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
