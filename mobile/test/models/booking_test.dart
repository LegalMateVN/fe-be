import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/booking.dart';
import 'package:legalmate/models/chat.dart';
import 'package:legalmate/models/consultation.dart';

import '../support/fakes_booking.dart';

void main() {
  group('BookingPrefill', () {
    test('goes through the route query and back unchanged', () {
      final prefill = BookingPrefill(
        mode: ConsultationMode.scheduled,
        serviceId: 10,
        startAt: DateTime.utc(2026, 11, 13, 2),
        problem: 'Divorce & custody?',
        channel: ConsultationChannel.call,
        origin: PrefillOrigin.rebook,
      );

      expect(BookingPrefill.fromQuery(prefill.toQuery()), prefill);
    });

    test('ignores a query without a valid service', () {
      expect(BookingPrefill.fromQuery({'mode': 'instant'}), isNull);
      expect(BookingPrefill.fromQuery({'service': 'abc'}), isNull);
      expect(BookingPrefill.fromQuery({'service': '0'}), isNull);
    });

    test('drops the time of an instant request and clips the problem', () {
      final prefill = BookingPrefill.fromQuery({
        'mode': 'instant',
        'service': '4',
        'start': '2026-11-13T02:00:00.000Z',
        'problem': 'x' * 2100,
      })!;

      expect(prefill.startAt, isNull);
      expect(prefill.problem, hasLength(2000));
      expect(prefill.origin, PrefillOrigin.assistant);
    });

    test('comes from the AI draft only when it names a service', () {
      BookingDraft draft(Object? serviceId) => BookingDraft.fromJson({
        'lawyerSlug': 'lawyer-a',
        'lawyerName': 'Le Hoang Nam',
        'serviceId': serviceId,
        'serviceName': 'Quick question',
        'durationMinutes': 30,
        'price': 300000,
        'mode': 'scheduled',
        'startAt': '2026-11-13T02:00:00.000Z',
        'problemDescription': 'My landlord keeps the deposit.',
      })!;

      final prefill = BookingPrefill.fromDraft(draft(10))!;
      expect(prefill.serviceId, 10);
      expect(prefill.startAt, DateTime.utc(2026, 11, 13, 2));
      expect(prefill.problem, 'My landlord keeps the deposit.');
      expect(BookingPrefill.fromDraft(draft(null)), isNull);
    });

    test('comes from "book again" unless it is blocked or has no package', () {
      final rebook = BookingPrefill.fromRebook(
        const ConsultationRebook(mode: ConsultationMode.instant, serviceId: 7),
        ConsultationChannel.call,
      )!;
      expect(rebook.mode, ConsultationMode.instant);
      expect(rebook.channel, ConsultationChannel.call);
      expect(rebook.origin, PrefillOrigin.rebook);

      expect(
        BookingPrefill.fromRebook(
          const ConsultationRebook(mode: ConsultationMode.scheduled),
          ConsultationChannel.chat,
        ),
        isNull,
      );
      expect(
        BookingPrefill.fromRebook(
          const ConsultationRebook(
            mode: ConsultationMode.scheduled,
            serviceId: 7,
            blockedReason: RebookBlock.noService,
          ),
          ConsultationChannel.chat,
        ),
        isNull,
      );
    });
  });

  group('ClientConsultationDetail', () {
    test('reads the detail of a finished consultation', () {
      final detail = ClientConsultationDetail.fromJson({
        ...consultationJson(status: 'completed', canCancel: false),
        'settlementStatus': 'partially_refunded',
        'outcome': {
          'summary': 'Talked it through.',
          'legalBasis': 'Civil Code art. 357',
          'recommendations': 'Send a written demand.',
          'submittedAt': '2026-11-20T03:00:00.000Z',
        },
        'review': {
          'rating': 4,
          'comment': null,
          'isAnonymous': true,
          'isHidden': false,
          'createdAt': '2026-11-20T04:00:00.000Z',
          'updatedAt': '2026-11-20T04:00:00.000Z',
        },
        'canReview': true,
        'rebook': {
          'serviceId': null,
          'mode': 'scheduled',
          'blockedReason': 'no_service',
        },
        'reports': [
          {
            'id': 3,
            'category': 'dispute_refund',
            'status': 'resolved',
            'description': 'The lawyer left early.',
            'adminNote': 'Half refunded.',
            'refundAmount': 150000,
            'createdAt': '2026-11-20T05:00:00.000Z',
            'resolvedAt': '2026-11-21T05:00:00.000Z',
          },
        ],
        'canReport': true,
        'canDispute': false,
        'disputeDeadline': null,
      });

      expect(detail.status, ConsultationStatus.completed);
      expect(detail.settlementStatus, SettlementStatus.partiallyRefunded);
      expect(detail.canCancel, isFalse);
      expect(detail.outcome!.legalBasis, 'Civil Code art. 357');
      expect(detail.review!.isAnonymous, isTrue);
      expect(detail.rebook!.blockedReason, RebookBlock.noService);
      expect(detail.reports.single.category, ReportCategory.disputeRefund);
      expect(detail.reports.single.refundAmount, 150000);
    });

    test('a deleted lawyer has no name', () {
      final consultation = ClientConsultation.fromJson({
        ...consultationJson(),
        'lawyer': {'slug': 'gone', 'name': null, 'avatarUrl': null},
      });

      expect(consultation.lawyer.isDeleted, isTrue);
    });
  });
}
