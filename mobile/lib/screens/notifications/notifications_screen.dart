import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/auth_user.dart';
import '../../router/notification_target.dart';
import '../../services/core/api_exception.dart';
import '../../state/account_state.dart';
import '../../state/auth_state.dart';
import '../../widgets/layout/detail_scaffold.dart';
import '../../widgets/notifications/notification_tile.dart';
import '../../widgets/ui/dialogs.dart';
import '../../widgets/ui/state_views.dart';

// The web's notification bell as a page: newest first, more as it scrolls,
// tap to mark read and open its page (router/notification_target.dart; each
// type gets one as its page lands in steps 4-10), "mark all as read".
class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  final _scroll = ScrollController();

  @override
  void initState() {
    super.initState();
    _scroll.addListener(() {
      if (_scroll.position.extentAfter < 300) {
        ref.read(notificationsProvider.notifier).loadMore();
      }
    });
  }

  @override
  void dispose() {
    _scroll.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(notificationsProvider);
    final controller = ref.read(notificationsProvider.notifier);
    final auth = ref.watch(authControllerProvider);
    final role = auth is SignedIn ? auth.user.role : UserRole.user;
    final hasUnread = state.items.any((n) => !n.isRead);

    final Widget body;
    if (state.items.isEmpty && state.loading) {
      body = const LoadingView();
    } else if (state.items.isEmpty && state.error != null) {
      body = ErrorState(error: state.error, onRetry: controller.refresh);
    } else if (state.items.isEmpty) {
      body = EmptyState(
        icon: Icons.notifications_none_rounded,
        title: l10n.notificationsEmpty,
      );
    } else {
      body = RefreshIndicator(
        onRefresh: controller.refresh,
        child: ListView.separated(
          controller: _scroll,
          itemCount: state.items.length + (state.loading ? 1 : 0),
          separatorBuilder: (_, _) => const Divider(indent: 72),
          itemBuilder: (context, i) => i < state.items.length
              ? NotificationTile(
                  notification: state.items[i],
                  role: role,
                  onTap: () {
                    controller.markRead(state.items[i]);
                    final target = notificationTarget(state.items[i], role);
                    if (target != null) context.push(target);
                  },
                )
              : const LoadingView(compact: true),
        ),
      );
    }

    return DetailScaffold(
      title: l10n.notifications,
      actions: [
        if (hasUnread)
          TextButton(
            key: const Key('notifications.readAll'),
            onPressed: () async {
              try {
                await controller.markAllRead();
              } on ApiException catch (error) {
                if (context.mounted) {
                  showToast(context, errorMessage(l10n, error));
                }
              }
            },
            child: Text(l10n.markAllRead),
          ),
      ],
      body: body,
    );
  }
}
