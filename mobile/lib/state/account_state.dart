import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../models/account.dart';
import '../services/account_service.dart';
import '../services/core/api_exception.dart';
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

// The profile being edited (Account → Personal details).
final userProfileProvider = FutureProvider.autoDispose<UserProfile>(
  (ref) => ref.watch(accountServiceProvider).me(),
);

// How the signed-in account signs in; the screens as before (a password)
// when the backend can't say.
final signInMethodsProvider = FutureProvider.autoDispose<SignInMethods>((
  ref,
) async {
  if (ref.watch(_userIdProvider) == null) return SignInMethods.passwordOnly;
  try {
    return await ref.watch(accountServiceProvider).signInMethods();
  } on ApiException {
    return SignInMethods.passwordOnly;
  }
});

final deletionGraceDaysProvider = FutureProvider.autoDispose<int>(
  (ref) => ref.watch(accountServiceProvider).deletionGraceDays(),
);

class NotificationsState {
  const NotificationsState({
    this.items = const [],
    this.page = 0,
    this.hasMore = true,
    this.loading = false,
    this.error,
  });

  final List<AppNotification> items;
  final int page;
  final bool hasMore;
  final bool loading;
  final ApiException? error;
}

final notificationsProvider =
    NotifierProvider.autoDispose<NotificationsController, NotificationsState>(
      NotificationsController.new,
    );

// The notification list, newest first, a page at a time, as the web's
// bell. Reading one or all updates the bell's count.
class NotificationsController extends Notifier<NotificationsState> {
  AccountService get _service => ref.read(accountServiceProvider);

  @override
  NotificationsState build() {
    Future.microtask(loadMore);
    return const NotificationsState(loading: true);
  }

  Future<void> refresh() async {
    state = const NotificationsState(loading: true);
    await loadMore(force: true);
  }

  Future<void> loadMore({bool force = false}) async {
    if (!force && (!state.hasMore || (state.loading && state.page > 0))) return;
    state = NotificationsState(
      items: state.items,
      page: state.page,
      hasMore: state.hasMore,
      loading: true,
    );
    try {
      final page = await _service.notifications(page: state.page + 1);
      state = NotificationsState(
        items: [...state.items, ...page.items],
        page: page.page,
        hasMore: page.hasMore,
      );
    } on ApiException catch (error) {
      state = NotificationsState(
        items: state.items,
        page: state.page,
        hasMore: state.hasMore,
        error: error,
      );
    }
  }

  Future<void> markRead(AppNotification notification) async {
    if (notification.isRead) return;
    _replace((n) => n.id == notification.id ? n.markedRead() : n);
    try {
      await _service.markNotificationRead(notification.id);
    } on ApiException {
      // Stays read here; the next load shows the truth.
    }
    ref.invalidate(unreadNotificationsProvider);
  }

  Future<void> markAllRead() async {
    await _service.markAllNotificationsRead();
    _replace((n) => n.markedRead());
    ref.invalidate(unreadNotificationsProvider);
  }

  void _replace(AppNotification Function(AppNotification) f) {
    state = NotificationsState(
      items: [for (final n in state.items) f(n)],
      page: state.page,
      hasMore: state.hasMore,
    );
  }
}
