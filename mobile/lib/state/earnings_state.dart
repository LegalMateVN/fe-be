import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/earnings.dart';
import '../services/earnings_service.dart';
import 'auth_state.dart';

// Hoàng (mobile-app.md §11): the lawyer's earnings (overview in step 8a,
// the tab in step 8d).

final earningsServiceProvider = Provider(
  (ref) => EarningsService(ref.watch(apiClientProvider)),
);

final earningsSummaryProvider = FutureProvider.autoDispose<EarningsSummary>(
  (ref) => ref.watch(earningsServiceProvider).summary(),
);
