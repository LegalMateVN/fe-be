// Mirrors the client's shapes of frontend/types/consultation.ts and
// types/report.ts (backend consultation.mapper.ts, report.mapper.ts).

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
  rejected,
  expired,
  cancelled,
  completed,
  disputed;

  static ConsultationStatus parse(Object? value) => switch (value) {
    'confirmed' => confirmed,
    'in_progress' => inProgress,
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
// on right now, and ended (the one that ended last first).
enum ClientConsultationTab {
  upcoming,
  inProgress,
  past;

  String get value => switch (this) {
    inProgress => 'in_progress',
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

// The lawyer, as the client sees them. name is null for a deleted account
// ("Tài khoản đã xoá").
class ConsultationLawyer {
  const ConsultationLawyer({required this.slug, this.name, this.avatarUrl});

  final String slug;
  final String? name;
  final String? avatarUrl;

  bool get isDeleted => name == null;

  factory ConsultationLawyer.fromJson(Map<String, dynamic> json) =>
      ConsultationLawyer(
        slug: json['slug'] as String? ?? '',
        name: json['name'] as String?,
        avatarUrl: json['avatarUrl'] as String?,
      );
}

// A row of GET /consultations, and what POST /consultations(/instant)
// answers.
class ClientConsultation {
  const ClientConsultation({
    required this.slug,
    required this.mode,
    required this.channel,
    required this.status,
    required this.settlementStatus,
    required this.startAt,
    required this.endAt,
    required this.respondBy,
    required this.serviceName,
    required this.price,
    required this.problemDescription,
    required this.createdAt,
    required this.lawyer,
    required this.canCancel,
    this.conversationSlug,
    this.cancelledBy,
    this.cancelReason,
    this.outcome,
    this.completedAt,
    this.cancelDeadline,
  });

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
  final int price;
  final String problemDescription;
  final CancelledBy? cancelledBy;
  // A cancellation's or a rejection's reason.
  final String? cancelReason;
  final ConsultationOutcome? outcome;
  final DateTime? completedAt;
  final DateTime createdAt;
  final ConsultationLawyer lawyer;
  final bool canCancel;
  final DateTime? cancelDeadline;

  // An instant request still waiting for the lawyer.
  bool get isWaitingInstant =>
      mode == ConsultationMode.instant &&
      status == ConsultationStatus.requested;

  factory ClientConsultation.fromJson(Map<String, dynamic> json) {
    final actions = json['actions'] as Map<String, dynamic>? ?? const {};
    return ClientConsultation(
      slug: json['slug'] as String,
      conversationSlug: json['conversationSlug'] as String?,
      mode: ConsultationMode.parse(json['mode']),
      channel: ConsultationChannel.parse(json['channel']),
      status: ConsultationStatus.parse(json['status']),
      settlementStatus: SettlementStatus.parse(json['settlementStatus']),
      startAt: DateTime.parse(json['startAt'] as String),
      endAt: DateTime.parse(json['endAt'] as String),
      respondBy: DateTime.parse(json['respondBy'] as String),
      serviceName: json['serviceName'] as String? ?? '',
      price: _int(json['price']),
      problemDescription: json['problemDescription'] as String? ?? '',
      cancelledBy: CancelledBy.parse(json['cancelledBy']),
      cancelReason: json['cancelReason'] as String?,
      outcome: ConsultationOutcome.fromJson(json['outcome']),
      completedAt: _date(json['completedAt']),
      createdAt: DateTime.parse(json['createdAt'] as String),
      lawyer: ConsultationLawyer.fromJson(
        json['lawyer'] as Map<String, dynamic>,
      ),
      canCancel: actions['canCancel'] as bool? ?? false,
      cancelDeadline: _date(actions['cancelDeadline']),
    );
  }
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
  const ClientConsultationDetail({
    required super.slug,
    required super.mode,
    required super.channel,
    required super.status,
    required super.settlementStatus,
    required super.startAt,
    required super.endAt,
    required super.respondBy,
    required super.serviceName,
    required super.price,
    required super.problemDescription,
    required super.createdAt,
    required super.lawyer,
    required super.canCancel,
    required this.canReview,
    required this.reports,
    required this.canReport,
    required this.canDispute,
    super.conversationSlug,
    super.cancelledBy,
    super.cancelReason,
    super.outcome,
    super.completedAt,
    super.cancelDeadline,
    this.review,
    this.rebook,
    this.disputeDeadline,
  });

  final ConsultationReview? review;
  final bool canReview;
  // Null while the consultation is still live, and on a disputed one.
  final ConsultationRebook? rebook;
  // The client's own reports on it, newest first.
  final List<ConsultationReport> reports;
  final bool canReport;
  final bool canDispute;
  final DateTime? disputeDeadline;

  factory ClientConsultationDetail.fromJson(Map<String, dynamic> json) {
    final base = ClientConsultation.fromJson(json);
    return ClientConsultationDetail(
      slug: base.slug,
      conversationSlug: base.conversationSlug,
      mode: base.mode,
      channel: base.channel,
      status: base.status,
      settlementStatus: base.settlementStatus,
      startAt: base.startAt,
      endAt: base.endAt,
      respondBy: base.respondBy,
      serviceName: base.serviceName,
      price: base.price,
      problemDescription: base.problemDescription,
      cancelledBy: base.cancelledBy,
      cancelReason: base.cancelReason,
      outcome: base.outcome,
      completedAt: base.completedAt,
      createdAt: base.createdAt,
      lawyer: base.lawyer,
      canCancel: base.canCancel,
      cancelDeadline: base.cancelDeadline,
      review: ConsultationReview.fromJson(json['review']),
      canReview: json['canReview'] as bool? ?? false,
      rebook: ConsultationRebook.fromJson(json['rebook']),
      reports: [
        for (final report in json['reports'] as List? ?? const [])
          ConsultationReport.fromJson(report as Map<String, dynamic>),
      ],
      canReport: json['canReport'] as bool? ?? false,
      canDispute: json['canDispute'] as bool? ?? false,
      disputeDeadline: _date(json['disputeDeadline']),
    );
  }
}
