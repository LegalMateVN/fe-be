import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/router/redirect.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/auth_state.dart';

import '../support/app_harness.dart';
import '../support/fakes.dart';

// The legal documents on the app (backend src/modules/legal): readable by
// everyone, listed under Account with the agreement on record.
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;

  final me = {
    'id': 1,
    'name': 'Nguyen Van A',
    'email': 'client@example.com',
    'isActive': true,
    'role': 'user',
    'termsAcceptedAt': '2026-11-24T03:00:00.000Z',
    'termsVersion': '2026-11-24',
  };

  Map<String, dynamic> documentJson(String slug, String title) => {
    'slug': slug,
    'title': title,
    'version': '2026-11-24',
    'effectiveDate': '2026-11-24',
    'content':
        '# $title\n\n_Version 2026-11-24_\n\n## 1. About\n\n'
        'Cancel up to 30 minutes before. See the '
        '[Privacy Policy](/legal/privacy-policy).\n',
  };

  setUp(() {
    backend = FakeBackend()
      ..on('GET /users/me', (_) => FakeResponse.ok(me))
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /legal/terms-of-use',
        (_) => FakeResponse.ok(documentJson('terms-of-use', 'Terms of Use')),
      )
      ..on(
        'GET /legal/privacy-policy',
        (_) =>
            FakeResponse.ok(documentJson('privacy-policy', 'Privacy Policy')),
      );
    stubCatalog(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson());
  });

  test('the documents open for everyone, a lawyer included', () {
    final location = Routes.legalDocument('terms-of-use');
    expect(redirectFor(const SignedOut(), location), isNull);
    expect(
      redirectFor(SignedIn(AuthUser.fromJson(userJson())), location),
      isNull,
    );
    expect(
      redirectFor(
        SignedIn(AuthUser.fromJson(userJson(role: 'lawyer'))),
        location,
      ),
      isNull,
    );
  });

  testWidgets('Account lists the documents and the agreement on record', (
    tester,
  ) async {
    await pumpTestApp(tester, backend, store, height: 1400);
    await tester.tap(find.byKey(const Key('nav.Account')));
    await tester.pumpAndSettle();
    await tester.ensureVisible(find.byKey(const Key('account.legal')));
    await tester.tap(find.byKey(const Key('account.legal')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('legal.acceptedOn')), findsOneWidget);
    expect(find.byKey(const Key('legal.terms-of-use')), findsOneWidget);
    expect(find.byKey(const Key('legal.privacy-policy')), findsOneWidget);
    // A client's list has no rules for lawyers.
    expect(find.byKey(const Key('legal.lawyer-terms')), findsNothing);

    // A document reads in the app.
    await tester.tap(find.byKey(const Key('legal.terms-of-use')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('legal.document')), findsOneWidget);
    expect(find.textContaining('Cancel up to 30 minutes'), findsOneWidget);
    // The title is in the bar, not repeated in the body.
    expect(find.text('Terms of Use'), findsOneWidget);
  });
}
