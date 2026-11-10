import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// Account → personal details, password, settings, notifications, delete,
// on a fake backend.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  final me = {
    'id': 1,
    'name': 'Nguyen Van A',
    'email': 'client@example.com',
    'phone': '0912345678',
    'dateOfBirth': '1990-05-01',
    'isActive': true,
    'avatarUrl': null,
    'created_At': '2025-11-24T06:17:03.445Z',
    'role': 'user',
  };

  setUp(() {
    backend = FakeBackend()
      ..on('POST /auth/logout', (_) => FakeResponse.ok(null))
      ..on('GET /users/me', (_) => FakeResponse.ok(me))
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 2}),
      )
      ..on(
        'GET /users/deletion-policy',
        (_) => FakeResponse.ok({'graceDays': 14}),
      );
    stubCatalog(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson());
  });

  Future<void> openAccount(WidgetTester tester) async {
    await pumpTestApp(tester, backend, store, height: 1400);
    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
  }

  testWidgets('edits the personal details', (tester) async {
    backend.on(
      'PATCH /users/me',
      (request) => FakeResponse.ok({...me, ...(request.data as Map)}),
    );
    await openAccount(tester);
    await tester.tap(find.text('Personal details'));
    await tester.pumpAndSettle();

    expect(find.text('client@example.com'), findsOneWidget);
    await tester.enterText(
      find.byKey(const Key('profile.name')),
      'Nguyen Van B',
    );
    await tester.tap(find.byKey(const Key('profile.save')));
    await tester.pumpAndSettle();

    expect(backend.requestsTo('PATCH /users/me').single.data, {
      'name': 'Nguyen Van B',
      'phone': '0912345678',
      'dateOfBirth': '1990-05-01',
    });
    expect(find.text('Information updated successfully.'), findsOneWidget);
    expect(store.session?.user.name, 'Nguyen Van B');
  });

  testWidgets('changes the password with the rule checklist', (tester) async {
    backend.on(
      'PATCH /users/me/password',
      (_) => FakeResponse.ok(null, message: 'Password changed'),
    );
    await openAccount(tester);
    await tester.tap(find.text('Change password'));
    await tester.pumpAndSettle();

    await tester.enterText(
      find.byKey(const Key('password.current')),
      'Old@1234',
    );
    await tester.enterText(find.byKey(const Key('password.new')), 'new');
    await tester.pump();
    expect(find.byKey(const Key('rule.lowercase.true')), findsOneWidget);
    expect(find.byKey(const Key('rule.uppercase.false')), findsOneWidget);

    await tester.enterText(find.byKey(const Key('password.new')), 'New@1234');
    await tester.enterText(
      find.byKey(const Key('password.confirm')),
      'New@1234',
    );
    await tester.tap(find.byKey(const Key('password.submit')));
    await tester.pumpAndSettle();

    expect(backend.requestsTo('PATCH /users/me/password').single.data, {
      'currentPassword': 'Old@1234',
      'newPassword': 'New@1234',
    });
    expect(find.text('Password changed'), findsOneWidget);
  });

  testWidgets('settings switch the app language', (tester) async {
    await openAccount(tester);
    await tester.tap(find.text('Settings'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('segment.vi')));
    await tester.pumpAndSettle();

    expect(find.text('Cài đặt'), findsOneWidget);
    expect(find.text('Ngôn ngữ'), findsOneWidget);
  });

  testWidgets('lists notifications and marks them read', (tester) async {
    backend
      ..on(
        'GET /notifications',
        (_) => pagedResponse([
          {
            'id': 7,
            'type': 'topup_succeeded',
            'data': {'amount': 200000, 'provider': 'PayOS'},
            'readAt': null,
            'createdAt': '2026-11-10T01:18:00.095Z',
          },
          {
            'id': 8,
            'type': 'verification_approved',
            'data': {},
            'readAt': '2026-11-09T01:00:00.000Z',
            'createdAt': '2026-11-09T01:00:00.000Z',
          },
        ]),
      )
      ..on('PATCH /notifications/7/read', (_) => FakeResponse.ok(null))
      ..on('PATCH /notifications/read-all', (_) => FakeResponse.ok(null));
    await openAccount(tester);
    await tester.tap(find.text('Notifications'));
    await tester.pumpAndSettle();

    expect(find.text('Topped up ₫200,000 via PayOS.'), findsOneWidget);
    await tester.tap(find.byKey(const Key('notification.7')));
    await tester.pumpAndSettle();
    expect(backend.requestsTo('PATCH /notifications/7/read'), hasLength(1));
    // Nothing unread left: no "mark all" button.
    expect(find.byKey(const Key('notifications.readAll')), findsNothing);
  });

  testWidgets('deleting asks for a reason, then shows why it is refused', (
    tester,
  ) async {
    backend.on(
      'DELETE /users/me',
      (_) => FakeResponse.error(400, 'Cannot delete this account yet', [
        'walletBalance',
      ]),
    );
    await openAccount(tester);
    await tester.drag(find.byType(ListView).first, const Offset(0, -800));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('account.delete')));
    await tester.pumpAndSettle();

    expect(find.textContaining('after 14 days'), findsOneWidget);
    await tester.tap(find.byKey(const Key('delete.submit')));
    await tester.pumpAndSettle();
    expect(
      find.text('Please choose why you are deleting your account.'),
      findsOneWidget,
    );

    await tester.tap(find.byKey(const Key('delete.reason.other')));
    await tester.pumpAndSettle();
    await tester.enterText(
      find.byKey(const Key('delete.note')),
      'Moving abroad',
    );
    await tester.enterText(
      find.byKey(const Key('delete.password')),
      'Demo@123',
    );
    await tester.tap(find.byKey(const Key('delete.submit')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('dialog.confirm')));
    await tester.pumpAndSettle();

    expect(backend.requestsTo('DELETE /users/me').single.data, {
      'password': 'Demo@123',
      'reason': 'other',
      'note': 'Moving abroad',
    });
    expect(
      find.textContaining('The wallet still holds money.'),
      findsOneWidget,
    );
    expect(store.session, isNotNull);
  });
}
