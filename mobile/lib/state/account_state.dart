import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/account.dart';
import '../services/account_service.dart';
import 'auth_state.dart';

final accountServiceProvider = Provider(
  (ref) => AccountService(ref.watch(apiClientProvider)),
);

// Signed-in user's id, null when signed out: the providers below reload
// for each user and stay empty when nobody is signed in.
final _userIdProvider = Provider<String?>((ref) {
  final auth = ref.watch(authControllerProvider);
  return auth is SignedIn ? auth.user.id : null;
});

final walletSummaryProvider = FutureProvider.autoDispose<WalletSummary?>((
  ref,
) async {
  if (ref.watch(_userIdProvider) == null) return null;
  return ref.watch(accountServiceProvider).wallet();
});

// The bell badge.
final unreadNotificationsProvider = FutureProvider.autoDispose<int>((
  ref,
) async {
  if (ref.watch(_userIdProvider) == null) return 0;
  return ref.watch(accountServiceProvider).unreadNotifications();
});

final myLawyerOverviewProvider = FutureProvider.autoDispose<MyLawyerOverview?>((
  ref,
) async {
  if (ref.watch(_userIdProvider) == null) return null;
  return ref.watch(accountServiceProvider).myLawyerProfile();
});
