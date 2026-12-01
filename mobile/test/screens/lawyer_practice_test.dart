import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/router/app_router.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/composer_state.dart';
import 'package:legalmate/widgets/ui/app_button.dart';

import '../support/app_harness.dart';
import '../support/fakes_lawyer_area.dart';

// The lawyer's practice profile and the preview of their page (step 8c)
// on a fake backend (the test device speaks English).
void main() {
  late FakeBackend backend;
  late MemorySessionStore store;
  late FakeDocumentPicker picker;
  late Map<String, dynamic> profile;

  setUp(() async {
    await resetTestPreferences();
    profile = practiceProfileJson();
    picker = FakeDocumentPicker();
    backend = FakeBackend()
      ..on(
        'GET /notifications/unread-count',
        (_) => FakeResponse.ok({'count': 0}),
      )
      ..on(
        'GET /wallets/me',
        (_) => FakeResponse.ok({'balance': 0, 'pendingBalance': 0}),
      )
      ..on('GET /lawyers/me', (_) => FakeResponse.ok(profile))
      ..on(
        'GET /lawyer/earnings/summary',
        (_) => FakeResponse.ok(earningsSummaryJson()),
      )
      ..on('GET /lawyers/me/services', (_) => FakeResponse.ok(myServicesJson()))
      ..on(
        'GET /lawyers/me/preview',
        (_) => FakeResponse.ok(lawyerPreviewJson()),
      )
      ..on('GET /lawyers/lawyer-a/reviews', (_) => pagedResponse(const []));
    stubCatalog(
      backend,
      areas: [areaJson(1, 'Land law', 'land'), areaJson(2, 'Family', 'family')],
    );
    LawyerConsultationsStub(backend);
    store = MemorySessionStore();
    signedInAs(backend, store, userJson(role: 'lawyer'));
  });

  Future<void> start(WidgetTester tester) => pumpTestApp(
    tester,
    backend,
    store,
    height: 2400,
    overrides: [attachmentPickerProvider.overrideWithValue(picker)],
  );

  Future<void> open(WidgetTester tester, String location) async {
    await start(tester);
    ProviderScope.containerOf(tester.element(find.byType(Scaffold).first))
        .read(routerProvider)
        .push(location);
    await tester.pumpAndSettle();
  }

  // The page is a lazy list: scrolls until `finder` is built and shown.
  Future<void> reveal(WidgetTester tester, Finder finder) async {
    if (finder.evaluate().isEmpty) {
      await tester.scrollUntilVisible(
        finder,
        300,
        scrollable: find.byType(Scrollable).last,
      );
    }
    await tester.ensureVisible(finder);
    await tester.pumpAndSettle();
  }

  Future<void> tapKey(WidgetTester tester, String key) async {
    await reveal(tester, find.byKey(Key(key)));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(Key(key)));
    await tester.pumpAndSettle();
  }

  Future<void> type(WidgetTester tester, String key, String text) async {
    await reveal(tester, find.byKey(Key(key)));
    await tester.enterText(find.byKey(Key(key)), text);
    await tester.pump();
  }

  bool enabled(WidgetTester tester, String key) =>
      tester.widget<AppButton>(find.byKey(Key(key))).onPressed != null;

  bool submitEnabled(WidgetTester tester) => enabled(tester, 'practice.submit');

  group('review status', () {
    testWidgets('the overview banner opens the page with the checklist', (
      tester,
    ) async {
      profile = practiceProfileJson(
        bio: null,
        documents: [lawyerDocumentJson()],
        missingRequirements: ['bio', 'barCardDocument'],
      );
      await start(tester);
      await tester.tap(find.byKey(const Key('lawyer.verification')));
      await tester.pumpAndSettle();

      expect(find.text('Practice profile'), findsWidgets);
      expect(find.text('To complete before submitting'), findsOneWidget);
      expect(find.text('Draft'), findsOneWidget);
      expect(submitEnabled(tester), isFalse);
      // The checklist ticks what is done and leaves the rest open.
      final open = find.byIcon(Icons.radio_button_unchecked);
      expect(
        find.descendant(
          of: find.byKey(const Key('practice.requirement.bio')),
          matching: open,
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byKey(const Key('practice.requirement.licenseNumber')),
          matching: find.byIcon(Icons.check_circle_rounded),
        ),
        findsOneWidget,
      );
    });

    testWidgets('a refused submission shows what is still missing', (
      tester,
    ) async {
      backend.on(
        'POST /lawyers/me/submit',
        (_) => FakeResponse.error(400, 'Profile is incomplete', {
          'missingRequirements': ['licenseDocument'],
        }),
      );
      await open(tester, Routes.lawyerPractice);
      expect(submitEnabled(tester), isTrue);

      await tapKey(tester, 'practice.submit');
      expect(
        find.text(
          'Profile is incomplete: Photo/scan of your practising certificate',
        ),
        findsOneWidget,
      );
      expect(
        find.descendant(
          of: find.byKey(const Key('practice.requirement.licenseDocument')),
          matching: find.byIcon(Icons.radio_button_unchecked),
        ),
        findsOneWidget,
      );
      expect(submitEnabled(tester), isFalse);
    });

    testWidgets('submitting locks the profile while it is reviewed', (
      tester,
    ) async {
      backend.on('POST /lawyers/me/submit', (_) {
        profile = practiceProfileJson(verificationStatus: 'pending');
        return FakeResponse.ok(profile);
      });
      await open(tester, Routes.lawyerPractice);

      await tapKey(tester, 'practice.submit');
      expect(backend.requestsTo('POST /lawyers/me/submit'), hasLength(1));
      expect(find.text('Pending'), findsOneWidget);
      expect(
        find.text('Your profile is under review, so editing is locked.'),
        findsOneWidget,
      );
      expect(find.byKey(const Key('practice.save')), findsNothing);
      expect(find.byKey(const Key('practice.submit')), findsNothing);
      expect(find.byKey(const Key('practice.upload.license')), findsNothing);
    });

    testWidgets('a rejected profile shows the reason and submits again', (
      tester,
    ) async {
      profile = practiceProfileJson(
        verificationStatus: 'rejected',
        rejectionReason: 'The certificate scan is blurry.',
      );
      await open(tester, Routes.lawyerPractice);

      expect(find.text('Reason: The certificate scan is blurry.'), findsOne);
      expect(find.text('Submit again'), findsOneWidget);
    });
  });

  group('professional information', () {
    testWidgets('saves the fields and the areas', (tester) async {
      backend.on('PATCH /lawyers/me', (request) {
        profile = practiceProfileJson(
          yearsOfExperience: 12,
          practiceAreas: [
            areaJson(1, 'Land law', 'land'),
            areaJson(2, 'Family', 'family'),
          ],
        );
        return FakeResponse.ok(profile);
      });
      await open(tester, Routes.lawyerPractice);

      await type(tester, 'practice.years', '12');
      await tapKey(tester, 'practice.area.2');
      await tapKey(tester, 'practice.save');

      final body =
          backend.requestsTo('PATCH /lawyers/me').single.data
              as Map<String, dynamic>;
      expect(body['yearsOfExperience'], 12);
      expect(body['practiceAreaIds'], [1, 2]);
      // Still a draft, so the certificate number goes too.
      expect(body['licenseNumber'], '12345/TP/LS-CCHN');
      expect(find.text('Professional information saved.'), findsOneWidget);
    });

    testWidgets('unsaved edits survive scrolling to the documents', (
      tester,
    ) async {
      backend.on('PATCH /lawyers/me', (_) => FakeResponse.ok(profile));
      // A phone-sized screen: the documents are far below the form.
      await pumpTestApp(
        tester,
        backend,
        store,
        overrides: [attachmentPickerProvider.overrideWithValue(picker)],
      );
      ProviderScope.containerOf(tester.element(find.byType(Scaffold).first))
          .read(routerProvider)
          .push(Routes.lawyerPractice);
      await tester.pumpAndSettle();

      await type(tester, 'practice.years', '15');
      await reveal(tester, find.byKey(const Key('practice.upload.other')));
      await tapKey(tester, 'practice.save');

      expect(
        (backend.requestsTo('PATCH /lawyers/me').single.data
            as Map<String, dynamic>)['yearsOfExperience'],
        15,
      );
    });

    testWidgets('years out of range are refused before sending', (
      tester,
    ) async {
      await open(tester, Routes.lawyerPractice);

      await type(tester, 'practice.years', '80');
      await tapKey(tester, 'practice.save');

      expect(
        find.text('Years of experience must be a whole number from 0 to 70'),
        findsOneWidget,
      );
      expect(backend.requestsTo('PATCH /lawyers/me'), isEmpty);
    });

    // Everything on an approved profile is what the admin vouched for, the
    // years of experience too: changes go through an update request.
    testWidgets('approved: the form only shows the profile', (tester) async {
      profile = practiceProfileJson(verificationStatus: 'approved');
      await open(tester, Routes.lawyerPractice);

      expect(find.byKey(const Key('practice.lockedApproved')), findsOne);
      expect(find.byKey(const Key('practice.save')), findsNothing);
      final years = tester.widget<TextField>(
        find.byKey(const Key('practice.years')),
      );
      expect(years.readOnly, isTrue);
      // Education and work only change through an update request too.
      expect(
        find.byKey(const Key('practice.experience.21.edit')),
        findsNothing,
      );
    });
  });

  group('education and work', () {
    testWidgets('a current workplace needs its address', (tester) async {
      backend.on('POST /lawyers/me/experiences', (_) {
        profile = practiceProfileJson(
          experiences: [
            experienceJson(),
            experienceJson(id: 22, title: 'Associate', organization: 'A&B'),
          ],
        );
        return FakeResponse.ok(profile);
      });
      await open(tester, Routes.lawyerPractice);

      await tester.ensureVisible(find.byKey(const Key('practice.experiences')));
      await tester.tap(find.text('Add').first);
      await tester.pumpAndSettle();
      await tapKey(tester, 'experience.type.work');
      await type(tester, 'experience.title', 'Associate');
      await type(tester, 'experience.organization', 'A&B');
      await tapKey(tester, 'experience.save');
      expect(
        find.text('Please enter the address of your current workplace.'),
        findsOneWidget,
      );
      expect(backend.requestsTo('POST /lawyers/me/experiences'), isEmpty);

      await type(tester, 'experience.address', '1 Hai Ba Trung');
      await tapKey(tester, 'experience.save');
      expect(backend.requestsTo('POST /lawyers/me/experiences').single.data, {
        'type': 'work',
        'title': 'Associate',
        'organization': 'A&B',
        'address': '1 Hai Ba Trung',
        'fromDate': null,
        'toDate': null,
      });
      expect(find.byKey(const Key('practice.experience.22')), findsOneWidget);
    });

    testWidgets('deletes an entry after asking', (tester) async {
      backend.on('DELETE /lawyers/me/experiences/21', (_) {
        profile = practiceProfileJson(experiences: const []);
        return FakeResponse.ok(profile);
      });
      await open(tester, Routes.lawyerPractice);

      await tapKey(tester, 'practice.experience.21.delete');
      expect(find.text('Delete this entry?'), findsOneWidget);
      await tapKey(tester, 'dialog.confirm');
      expect(find.text('Nothing added yet.'), findsOneWidget);
    });
  });

  group('documents', () {
    testWidgets('uploads a picked PDF and reloads the checklist', (
      tester,
    ) async {
      picker.documents = [documentFile('the-moi.pdf')];
      backend.on('POST /lawyers/me/documents', (_) {
        profile = practiceProfileJson(
          documents: [
            lawyerDocumentJson(),
            lawyerDocumentJson(
              id: 13,
              type: 'bar_card',
              fileName: 'the-moi.pdf',
            ),
          ],
        );
        return FakeResponse.ok(lawyerDocumentJson(id: 13));
      });
      await open(tester, Routes.lawyerPractice);
      final loads = backend.requestsTo('GET /lawyers/me').length;

      await tapKey(tester, 'practice.upload.bar_card');
      await tester.tap(find.byKey(const Key('attach.documents')));
      await tester.pumpAndSettle();

      final form =
          backend.requestsTo('POST /lawyers/me/documents').single.data
              as FormData;
      expect(
        {for (final field in form.fields) field.key: field.value},
        {'type': 'bar_card'},
      );
      expect(form.files.single.value.filename, 'the-moi.pdf');
      expect(picker.askedExtensions, ['pdf', 'jpg', 'jpeg', 'png', 'webp']);
      expect(backend.requestsTo('GET /lawyers/me').length, greaterThan(loads));
      expect(find.text('the-moi.pdf'), findsOneWidget);
    });

    testWidgets('a file over 10 MB is refused on the phone', (tester) async {
      picker.documents = [documentFile('big.pdf', 10 * 1024 * 1024 + 1)];
      await open(tester, Routes.lawyerPractice);

      await tapKey(tester, 'practice.upload.license');
      await tester.tap(find.byKey(const Key('attach.documents')));
      await tester.pumpAndSettle();

      expect(find.text('The file must not exceed 10MB.'), findsOneWidget);
      expect(backend.requestsTo('POST /lawyers/me/documents'), isEmpty);
    });

    testWidgets('deletes a document after asking', (tester) async {
      backend.on('DELETE /lawyers/me/documents/12', (_) {
        profile = practiceProfileJson(
          documents: [lawyerDocumentJson()],
          missingRequirements: ['barCardDocument'],
        );
        return FakeResponse.ok(null);
      });
      await open(tester, Routes.lawyerPractice);

      await tapKey(tester, 'practice.deleteDocument.12');
      await tapKey(tester, 'dialog.confirm');
      expect(
        backend.requestsTo('DELETE /lawyers/me/documents/12'),
        hasLength(1),
      );
      expect(find.byKey(const Key('practice.document.12')), findsNothing);
      expect(submitEnabled(tester), isFalse);
    });
  });

  group('credential update', () {
    setUp(() {
      profile = practiceProfileJson(
        verificationStatus: 'approved',
        previousDocuments: [
          lawyerDocumentJson(
            id: 9,
            fileName: 'old.pdf',
            supersededAt: '2026-10-20T00:00:00.000Z',
          ),
        ],
      );
    });

    testWidgets('starts a request, replaces a document and submits', (
      tester,
    ) async {
      backend
        ..on('POST /lawyers/me/credential-update', (_) {
          profile = practiceProfileJson(
            verificationStatus: 'approved',
            credentialUpdate: credentialUpdateJson(),
          );
          return FakeResponse.ok(profile);
        })
        ..on('PATCH /lawyers/me/credential-update', (request) {
          final body = request.data as Map<String, dynamic>;
          profile = practiceProfileJson(
            verificationStatus: 'approved',
            credentialUpdate: credentialUpdateJson(
              licenseNumber:
                  body['licenseNumber'] as String? ?? '12345/TP/LS-CCHN',
              supersededDocuments: [lawyerDocumentJson()],
              hasChanges: true,
            ),
          );
          return FakeResponse.ok(profile);
        })
        ..on('POST /lawyers/me/credential-update/submit', (_) {
          profile = practiceProfileJson(
            verificationStatus: 'approved',
            credentialUpdate: credentialUpdateJson(
              status: 'pending',
              licenseNumber: '99999/TP/LS-CCHN',
              supersededDocuments: [lawyerDocumentJson()],
            ),
          );
          return FakeResponse.ok(profile);
        });
      await open(tester, Routes.lawyerPractice);
      await reveal(tester, find.byKey(const Key('practice.previous.9')));

      await tapKey(tester, 'credential.start');
      await tapKey(tester, 'credential.document.11.replace');
      expect(
        backend.requestsTo('PATCH /lawyers/me/credential-update').single.data,
        {
          'supersedeDocumentIds': [11],
        },
      );

      // Unsaved edits are saved first, then the request goes — any field
      // of the profile, not only the certificate.
      await type(tester, 'credential.licenseNumber', '99999/TP/LS-CCHN');
      await type(tester, 'credential.years', '50');
      expect(find.byKey(const Key('credential.current.years')), findsOne);
      await tapKey(tester, 'credential.submit');
      final patches = backend.requestsTo('PATCH /lawyers/me/credential-update');
      expect(patches.last.data, {
        'bio': 'Ten years of land and family cases.',
        'yearsOfExperience': 50,
        'licenseNumber': '99999/TP/LS-CCHN',
        'barAssociation': 'Ho Chi Minh City Bar',
        'lawFirm': 'Nam Law Firm',
        'province': 'Ho Chi Minh City',
        'practiceAreaIds': [1],
      });
      expect(
        backend.requestsTo('POST /lawyers/me/credential-update/submit'),
        hasLength(1),
      );
      await reveal(tester, find.byKey(const Key('credential.pending')));
      expect(find.byKey(const Key('credential.pending')), findsOneWidget);
      expect(find.text('Proposed: 99999/TP/LS-CCHN'), findsOneWidget);
      await reveal(tester, find.text('Old version · kept'));
      expect(find.text('Old version · kept'), findsOneWidget);
    });

    testWidgets('a request that would leave a gap cannot be sent', (
      tester,
    ) async {
      profile = practiceProfileJson(
        verificationStatus: 'approved',
        credentialUpdate: credentialUpdateJson(
          supersededDocuments: [lawyerDocumentJson()],
          hasChanges: true,
          missingRequirements: ['licenseDocument'],
        ),
      );
      await open(tester, Routes.lawyerPractice);

      await reveal(tester, find.byKey(const Key('credential.wouldMiss')));
      expect(
        find.text(
          'After this update the profile would miss: Photo/scan of your '
          'practising certificate',
        ),
        findsOneWidget,
      );
      expect(enabled(tester, 'credential.submit'), isFalse);
    });

    testWidgets('cancels a pending request after asking', (tester) async {
      profile = practiceProfileJson(
        verificationStatus: 'approved',
        credentialUpdate: credentialUpdateJson(status: 'pending'),
      );
      backend.on('DELETE /lawyers/me/credential-update', (_) {
        profile = practiceProfileJson(verificationStatus: 'approved');
        return FakeResponse.ok(profile);
      });
      await open(tester, Routes.lawyerPractice);

      await tapKey(tester, 'credential.cancel');
      expect(find.text('Cancel this update request?'), findsOneWidget);
      await tapKey(tester, 'dialog.confirm');
      expect(
        backend.requestsTo('DELETE /lawyers/me/credential-update'),
        hasLength(1),
      );
      await reveal(tester, find.byKey(const Key('credential.start')));
    });
  });

  group('preview', () {
    testWidgets('the services page opens the page as clients see it', (
      tester,
    ) async {
      await open(tester, Routes.lawyerServices);
      await tapKey(tester, 'services.preview');

      expect(find.text('Public page preview'), findsOneWidget);
      expect(
        find.text("You're viewing your page the way clients see it"),
        findsOneWidget,
      );
      expect(find.byKey(const Key('preview.notListed')), findsOneWidget);
      expect(find.byKey(const Key('preview.bookingNote')), findsOneWidget);
      expect(find.textContaining('Le Hoang Nam'), findsOneWidget);
      // No way to book yourself from the preview.
      expect(find.byKey(const Key('profile.book')), findsNothing);
    });

    testWidgets('a listed profile has no "not listed" note', (tester) async {
      backend.on(
        'GET /lawyers/me/preview',
        (_) => FakeResponse.ok(lawyerPreviewJson(isListed: true)),
      );
      await open(tester, Routes.lawyerPreview);

      expect(find.byKey(const Key('preview.banner')), findsOneWidget);
      expect(find.byKey(const Key('preview.notListed')), findsNothing);
    });
  });
}
