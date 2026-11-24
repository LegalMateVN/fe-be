// The VAT invoices of a consultation (backend src/modules/invoice,
// frontend types/invoice.ts).

// issued → cancelled (the whole price refunded after a dispute) | replaced
// (part of it refunded: a new invoice for what was paid takes its place).
enum InvoiceStatus {
  issued,
  cancelled,
  replaced;

  static InvoiceStatus parse(Object? value) => switch (value) {
    'cancelled' => cancelled,
    'replaced' => replaced,
    _ => issued,
  };
}

// One of them on the client's consultation page (GET /consultations/:slug,
// `invoices`, newest first).
class ConsultationInvoice {
  const ConsultationInvoice({
    required this.series,
    required this.number,
    required this.lookupCode,
    required this.issuedAt,
    required this.status,
    required this.totalAmount,
  });

  final String series;
  // 8 digits, as printed.
  final String number;
  // Opens the PDF (GET /invoices/lookup/:code/pdf), no token needed.
  final String lookupCode;
  final DateTime issuedAt;
  final InvoiceStatus status;
  // VND, VAT included.
  final int totalAmount;

  factory ConsultationInvoice.fromJson(Map<String, dynamic> json) =>
      ConsultationInvoice(
        series: json['series'] as String,
        number: json['number'] as String,
        lookupCode: json['lookupCode'] as String,
        issuedAt: DateTime.parse(json['issuedAt'] as String).toLocal(),
        status: InvoiceStatus.parse(json['status']),
        totalAmount: (json['totalAmount'] as num).toInt(),
      );
}
