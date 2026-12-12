// Mirrors frontend/types/consultation.ts and types/report.ts (backend
// consultation.mapper.ts, report.mapper.ts): the client's and the lawyer's
// shapes.

import 'invoice.dart';

enum ConsultationMode {
  scheduled,
  instant;

  String get value => name;

  static ConsultationMode parse(Object? value) =>
      value == 'instant' ? instant : scheduled;
}

// Chat is always possible; "call" is chat plus a call (§3.1).
enum ConsultationChannel {
  chat,
  call;

  String get value => name;

  static ConsultationChannel parse(Object? value) =>
      value == 'call' ? call : chat;
}

enum ConsultationStatus {
  requested,
  confirmed,
  inProgress,
  // The room closed and the outcome is still to come
  // (phase2-data-model.md §4, "Kết thúc").
  awaitingSummary,
  rejected,
  expired,
  cancelled,
  completed,
  disputed;

  static ConsultationStatus parse(Object? value) => switch (value) {
    'confirmed' => confirmed,
    'in_progress' => inProgress,
    'awaiting_summary' => awaitingSummary,
    'rejected' => rejected,
    'expired' => expired,
    'cancelled' => cancelled,
    'completed' => completed,
    'disputed' => disputed,
    _ => requested,
  };

  // Still ahead or running: the "upcoming" side of the list.
  bool get isLive =>
      this == requested || this == confirmed || this == inProgress;
}

// Where the money is (phase2-data-model.md §6).
enum SettlementStatus {
  held,
  released,
  settled,
  refunded,
  partiallyRefunded;

  String get value => switch (this) {
    partiallyRefunded => 'partially_refunded',
    _ => name,
  };

  static SettlementStatus parse(Object? value) => switch (value) {
    'released' => released,
    'settled' => settled,
    'refunded' => refunded,
    'partially_refunded' => partiallyRefunded,
    _ => held,
  };
}

// "admin" when a forced deletion of one side's account cancelled it.
enum CancelledBy {
  client,
  lawyer,
  admin;

  static CancelledBy? parse(Object? value) => switch (value) {
    'client' => client,
    'lawyer' => lawyer,
    'admin' => admin,
    _ => null,
  };
}

// The tabs of GET /consultations: booked but not started (soonest first),
// on right now, over with the outcome still to come (the longest-waiting
// first), and ended (the one that ended last first).
enum ClientConsultationTab {
  upcoming,
  inProgress,
  awaitingSummary,
  past;

  String get value => switch (this) {
    inProgress => 'in_progress',
    awaitingSummary => 'awaiting_summary',
    _ => name,
  };
}

DateTime? _date(Object? value) =>
    value is String ? DateTime.tryParse(value) : null;

int _int(Object? value) => (value as num?)?.toInt() ?? 0;

// The lawyer's "Kết quả tư vấn", required to complete a consultation.
class ConsultationOutcome {
  const ConsultationOutcome({
    required this.summary,
    required this.legalBasis,
    required this.recommendations,
    required this.submittedAt,
  });

  final String summary;
  final String legalBasis;
  final String recommendations;
  final DateTime submittedAt;

  static ConsultationOutcome? fromJson(Object? json) {
    if (json is! Map<String, dynamic>) return null;
    return ConsultationOutcome(
      summary: json['summary'] as String? ?? '',
      legalBasis: json['legalBasis'] as String? ?? '',
      recommendations: json['recommendations'] as String? ?? '',
      submittedAt: DateTime.parse(json['submittedAt'] as String),
    );
  }
}

// One side of a consultation as the other sees it. name is null for a
// deleted account ("Tài khoản đã xoá").
class ConsultationPerson {
  ConsultationPerson.fromJson(Map<String, dynamic> json)
    : name = json['name'] as String?,
      avatarUrl = json['avatarUrl'] as String?;

  final String? name;
  final String? avatarUrl;

  bool get isDeleted => name == null;
}

// The lawyer, as the client sees them.
class ConsultationLawyer extends ConsultationPerson {
  ConsultationLawyer.fromJson(super.json)
    : slug = json['slug'] as String? ?? '',
      super.fromJson();

  final String slug;
}

Map<String, dynamic> _actions(Map<String, dynamic> json) =>
    json['actions'] as Map<String, dynamic>? ?? const {};

// What both sides see of a consultation (backend toConsultationBase).
abstract class ConsultationBase {
  ConsultationBase.fromJson(Map<String, dynamic> json)
    : slug = json['slug'] as String,
      conversationSlug = json['conversationSlug'] as String?,
      mode = ConsultationMode.parse(json['mode']),
      channel = ConsultationChannel.parse(json['channel']),
      status = ConsultationStatus.parse(json['status']),
      settlementStatus = SettlementStatus.parse(json['settlementStatus']),
      startAt = DateTime.parse(json['startAt'] as String),
      endAt = DateTime.parse(json['endAt'] as String),
      respondBy = DateTime.parse(json['respondBy'] as String),
      serviceName = json['serviceName'] as String? ?? '',
      price = _int(json['price']),
      problemDescription = json['problemDescription'] as String? ?? '',
      cancelledBy = CancelledBy.parse(json['cancelledBy']),
      cancelReason = json['cancelReason'] as String?,
      lawyerNoShow = json['lawyerNoShow'] as bool? ?? false,
      outcome = ConsultationOutcome.fromJson(json['outcome']),
      completedAt = _date(json['completedAt']),
      createdAt = DateTime.parse(json['createdAt'] as String);

  final String slug;
  // The chat room for this pair; null on a booking made before step 6.
  final String? conversationSlug;
  final ConsultationMode mode;
  final ConsultationChannel channel;
  final ConsultationStatus status;
  final SettlementStatus settlementStatus;
  final DateTime startAt;
  final DateTime endAt;
  // When the lawyer must have answered the request.
  final DateTime respondBy;
  final String serviceName;
  // What the client pays.
  final int price;
  final String problemDescription;
  final CancelledBy? cancelledBy;
  // A cancellation's or a rejection's reason.
  final String? cancelReason;
  // Cancelled because the lawyer never turned up (the no-show run, or the
  // client giving up on an absent lawyer).
  final bool lawyerNoShow;
  final ConsultationOutcome? outcome;
  final DateTime? completedAt;
  final DateTime createdAt;

  // An instant request still waiting for the lawyer.
  bool get isWaitingInstant =>
      mode == ConsultationMode.instant &&
      status == ConsultationStatus.requested;
}

// A row of GET /consultations, and what POST /consultations(/instant)
// answers.
class ClientConsultation extends ConsultationBase {
  ClientConsultation.fromJson(super.json)
    : lawyer = ConsultationLawyer.fromJson(
        json['lawyer'] as Map<String, dynamic>,
      ),
      canCancel = _actions(json)['canCancel'] as bool? ?? false,
      cancelDeadline = _date(_actions(json)['cancelDeadline']),
      discountAmount = _int(json['discountAmount']),
      paidAmount = json['paidAmount'] == null
          ? _int(json['price'])
          : _int(json['paidAmount']),
      voucherLabel = _voucherLabel(json['voucher']),
      super.fromJson();

  final ConsultationLawyer lawyer;
  final bool canCancel;
  final DateTime? cancelDeadline;
  // A voucher spent on it (accountant-voucher.md § B4, V3): what it took
  // off, what the client paid (price − discount) and the voucher's code
  // or name (null without one).
  final int discountAmount;
  final int paidAmount;
  final String? voucherLabel;
}

String? _voucherLabel(Object? json) {
  if (json is! Map<String, dynamic>) return null;
  return json['code'] as String? ?? json['name'] as String?;
}

// The client's review of a consultation.
class ConsultationReview {
  const ConsultationReview({
    required this.rating,
    required this.isAnonymous,
    required this.isHidden,
    required this.createdAt,
    required this.updatedAt,
    this.comment,
  });

  final int rating;
  final String? comment;
  final bool isAnonymous;
  // Hidden by an admin: off the public profile and the rating.
  final bool isHidden;
  final DateTime createdAt;
  final DateTime updatedAt;

  static ConsultationReview? fromJson(Object? json) {
    if (json is! Map<String, dynamic>) return null;
    return ConsultationReview(
      rating: _int(json['rating']),
      comment: json['comment'] as String?,
      isAnonymous: json['isAnonymous'] as bool? ?? false,
      isHidden: json['isHidden'] as bool? ?? false,
      createdAt: DateTime.parse(json['createdAt'] as String),
      updatedAt: DateTime.parse(json['updatedAt'] as String),
    );
  }
}

// Why hiring this lawyer again is not on offer.
enum RebookBlock {
  lawyerUnavailable,
  noService;

  static RebookBlock? parse(Object? value) => switch (value) {
    'lawyer_unavailable' => lawyerUnavailable,
    'no_service' => noService,
    _ => null,
  };
}

// Hiring the same lawyer again from a consultation that is over: only a
// hint for the booking panel.
class ConsultationRebook {
  const ConsultationRebook({
    required this.mode,
    this.serviceId,
    this.blockedReason,
  });

  // Null when the package is gone.
  final int? serviceId;
  // Instant only when a request would be taken right now.
  final ConsultationMode mode;
  final RebookBlock? blockedReason;

  static ConsultationRebook? fromJson(Object? json) {
    if (json is! Map<String, dynamic>) return null;
    return ConsultationRebook(
      serviceId: (json['serviceId'] as num?)?.toInt(),
      mode: ConsultationMode.parse(json['mode']),
      blockedReason: RebookBlock.parse(json['blockedReason']),
    );
  }
}

// dispute_refund is the dispute of a consultation.
enum ReportCategory {
  misconduct,
  quality,
  disputeRefund,
  other;

  String get value => switch (this) {
    disputeRefund => 'dispute_refund',
    _ => name,
  };

  static ReportCategory parse(Object? value) => switch (value) {
    'misconduct' => misconduct,
    'quality' => quality,
    'dispute_refund' => disputeRefund,
    _ => other,
  };
}

enum ReportStatus {
  open,
  reviewing,
  resolved,
  dismissed;

  static ReportStatus parse(Object? value) => switch (value) {
    'reviewing' => reviewing,
    'resolved' => resolved,
    'dismissed' => dismissed,
    _ => open,
  };
}

// A report as the client sees it on their consultation.
class ConsultationReport {
  const ConsultationReport({
    required this.id,
    required this.category,
    required this.status,
    required this.description,
    required this.createdAt,
    this.adminNote,
    this.refundAmount,
    this.resolvedAt,
  });

  final int id;
  final ReportCategory category;
  final ReportStatus status;
  final String description;
  final String? adminNote;
  final int? refundAmount;
  final DateTime createdAt;
  final DateTime? resolvedAt;

  factory ConsultationReport.fromJson(Map<String, dynamic> json) =>
      ConsultationReport(
        id: _int(json['id']),
        category: ReportCategory.parse(json['category']),
        status: ReportStatus.parse(json['status']),
        description: json['description'] as String? ?? '',
        adminNote: json['adminNote'] as String?,
        refundAmount: (json['refundAmount'] as num?)?.toInt(),
        createdAt: DateTime.parse(json['createdAt'] as String),
        resolvedAt: _date(json['resolvedAt']),
      );
}

// GET /consultations/:slug.
class ClientConsultationDetail extends ClientConsultation {
  ClientConsultationDetail.fromJson(super.json)
    : review = ConsultationReview.fromJson(json['review']),
      canReview = json['canReview'] as bool? ?? false,
      rebook = ConsultationRebook.fromJson(json['rebook']),
      reports = [
        for (final report in json['reports'] as List? ?? const [])
          ConsultationReport.fromJson(report as Map<String, dynamic>),
      ],
      canReport = json['canReport'] as bool? ?? false,
      canDispute = json['canDispute'] as bool? ?? false,
      disputeDeadline = _date(json['disputeDeadline']),
      invoices = [
        for (final invoice in json['invoices'] as List? ?? const [])
          ConsultationInvoice.fromJson(invoice as Map<String, dynamic>),
      ],
      attendance = ConsultationAttendance.maybe(json['attendance']),
      super.fromJson();

  final ConsultationReview? review;
  final bool canReview;
  // Null while the consultation is still live, and on a disputed one.
  final ConsultationRebook? rebook;
  // The client's own reports on it, newest first.
  final List<ConsultationReport> reports;
  final bool canReport;
  final bool canDispute;
  final DateTime? disputeDeadline;
  // Its VAT invoices, newest first: issued on completion, then cancelled or
  // replaced after a dispute refund.
  final List<ConsultationInvoice> invoices;
  // While it runs: whether the lawyer has turned up (a message, a call) and
  // from when the client may cancel if not; null outside it.
  final ConsultationAttendance? attendance;
}

// phase2-data-model.md §4, "Vắng mặt": the lawyer turns up by messaging or
// calling; still absent at cancelFrom, the client may cancel with a full
// refund.
class ConsultationAttendance {
  const ConsultationAttendance({
    required this.lawyerPresent,
    required this.cancelFrom,
    required this.canCancel,
  });

  final bool lawyerPresent;
  final DateTime cancelFrom;
  final bool canCancel;

  static ConsultationAttendance? maybe(Object? json) =>
      json is Map<String, dynamic>
      ? ConsultationAttendance(
          lawyerPresent: json['lawyerPresent'] as bool? ?? false,
          cancelFrom: DateTime.parse(json['cancelFrom'] as String),
          canCancel: json['canCancel'] as bool? ?? false,
        )
      : null;
}

// The tabs of GET /lawyer/consultations: requests to answer (the one
// expiring first on top), accepted (soonest first), running now (as the
// client's tabs), the outcomes still to send (the longest-waiting first),
// and the history (the one that ended last first).
enum LawyerConsultationTab {
  requests,
  upcoming,
  inProgress,
  awaitingSummary,
  past;

  String get value => switch (this) {
    inProgress => 'in_progress',
    awaitingSummary => 'awaiting_summary',
    _ => name,
  };
}

// A row of GET /lawyer/consultations (backend toLawyerConsultation): the
// client, the split of the price, and what the lawyer can do next.
class LawyerConsultation extends ConsultationBase {
  LawyerConsultation.fromJson(super.json)
    : client = ConsultationPerson.fromJson(
        json['client'] as Map<String, dynamic>,
      ),
      platformFeePercent = (json['platformFeePercent'] as num?) ?? 0,
      standardFeePercent = (json['standardFeePercent'] as num?) ?? 0,
      feePromotionName = json['feePromotionName'] as String?,
      platformFee = _int(json['platformFee']),
      lawyerEarning = _int(json['lawyerEarning']),
      settleAt = _date(json['settleAt']),
      canRespond = _actions(json)['canRespond'] as bool? ?? false,
      canCancel = _actions(json)['canCancel'] as bool? ?? false,
      cancelDeadline = _date(_actions(json)['cancelDeadline']),
      canSubmitSummary = _actions(json)['canSubmitSummary'] as bool? ?? false,
      super.fromJson();

  final ConsultationPerson client;
  // The fee charged and the standard one at hire time: lower while the
  // new-lawyer fee (accountant-voucher.md § B8 L1) or a fee programme (L2,
  // named) ran.
  final num platformFeePercent;
  final num standardFeePercent;
  final String? feePromotionName;
  final int platformFee;
  // The price minus the fee: what the lawyer gets once it is completed.
  final int lawyerEarning;
  // When a released earning becomes withdrawable.
  final DateTime? settleAt;
  // Accept or reject a request still in time.
  final bool canRespond;
  final bool canCancel;
  final DateTime? cancelDeadline;
  // Running: sending the outcome completes it.
  final bool canSubmitSummary;

  // Past its end with no outcome yet: waiting for it, or still running for
  // the few minutes before its room closes.
  bool isOverdue(DateTime now) =>
      status == ConsultationStatus.awaitingSummary ||
      (status == ConsultationStatus.inProgress && !endAt.isAfter(now));
}

// GET /lawyer/consultations/:slug: a row plus the client's review and
// dispute.
class LawyerConsultationDetail extends LawyerConsultation {
  LawyerConsultationDetail.fromJson(super.json)
    : review = ConsultationReview.fromJson(json['review']),
      dispute = json['dispute'] is Map<String, dynamic>
          ? ConsultationReport.fromJson(json['dispute'] as Map<String, dynamic>)
          : null,
      super.fromJson();

  final ConsultationReview? review;
  final ConsultationReport? dispute;
}
