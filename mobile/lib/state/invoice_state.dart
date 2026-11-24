import 'dart:typed_data';

import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../services/invoice_service.dart';
import 'auth_state.dart';

final invoiceServiceProvider = Provider(
  (ref) => InvoiceService(ref.watch(apiClientProvider)),
);

// An invoice's PDF by its lookup code, for the in-app viewer and for
// saving or sharing it.
final invoicePdfProvider = FutureProvider.autoDispose.family<Uint8List, String>(
  (ref, lookupCode) => ref.watch(invoiceServiceProvider).pdf(lookupCode),
);
