// Topping up through a payment gateway (frontend/types/topup.ts).

enum PaymentProvider {
  payos('payos'),
  momo('momo');

  const PaymentProvider(this.value);

  final String value;

  static PaymentProvider? parse(Object? value) =>
      values.where((provider) => provider.value == value).firstOrNull;
}

// pending → paid | cancelled | expired | failed.
enum TopupStatus {
  pending,
  paid,
  cancelled,
  expired,
  failed;

  static TopupStatus parse(Object? value) =>
      values.where((status) => status.name == value).firstOrNull ?? failed;

  // Over without money moving: offer to top up again.
  bool get isUnpaidEnd =>
      this == cancelled || this == expired || this == failed;
}

class TopupOrder {
  const TopupOrder({
    required this.orderCode,
    required this.provider,
    required this.amount,
    required this.status,
    required this.expiresAt,
    required this.createdAt,
    this.checkoutUrl,
    this.paidAt,
  });

  final int orderCode;
  final PaymentProvider provider;
  final int amount;
  final TopupStatus status;
  // Only while the order can still be paid.
  final String? checkoutUrl;
  final DateTime expiresAt;
  final DateTime? paidAt;
  final DateTime createdAt;

  // Still payable on the gateway's page.
  bool get canResume => status == TopupStatus.pending && checkoutUrl != null;

  factory TopupOrder.fromJson(Map<String, dynamic> json) => TopupOrder(
    orderCode: (json['orderCode'] as num).toInt(),
    provider: PaymentProvider.parse(json['provider']) ?? PaymentProvider.payos,
    amount: (json['amount'] as num?)?.toInt() ?? 0,
    status: TopupStatus.parse(json['status']),
    checkoutUrl: json['checkoutUrl'] as String?,
    expiresAt: DateTime.parse(json['expiresAt'] as String),
    paidAt: DateTime.tryParse(json['paidAt'] as String? ?? ''),
    createdAt: DateTime.parse(json['createdAt'] as String),
  );
}

class TopupProviderOption {
  const TopupProviderOption({
    required this.provider,
    required this.enabled,
    required this.sandbox,
  });

  final PaymentProvider provider;
  // Its keys are set on the backend.
  final bool enabled;
  // A test environment: no real money moves.
  final bool sandbox;
}

// GET /wallets/me/topups/options.
class TopupOptions {
  const TopupOptions({
    required this.providers,
    required this.minAmount,
    required this.maxAmount,
  });

  final List<TopupProviderOption> providers;
  final int minAmount;
  final int maxAmount;

  factory TopupOptions.fromJson(Map<String, dynamic> json) => TopupOptions(
    providers: [
      for (final item in json['providers'] as List? ?? const [])
        if (PaymentProvider.parse((item as Map)['provider']) case final p?)
          TopupProviderOption(
            provider: p,
            enabled: item['enabled'] as bool? ?? false,
            sandbox: item['sandbox'] as bool? ?? false,
          ),
    ],
    minAmount: (json['minAmount'] as num?)?.toInt() ?? 0,
    maxAmount: (json['maxAmount'] as num?)?.toInt() ?? 0,
  );
}
