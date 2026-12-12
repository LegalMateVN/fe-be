import 'package:flutter/material.dart';

import '../../l10n/generated/app_localizations.dart';
import '../../models/account.dart';
import '../../models/auth_user.dart';
import '../../theme/tokens/colors.dart';
import '../../theme/tokens/dimens.dart';
import '../../utils/format.dart';
import '../../utils/notification_text.dart';

// One notification, like a message row: an icon by kind, the sentence,
// when, and a red dot while unread.
class NotificationTile extends StatelessWidget {
  const NotificationTile({
    super.key,
    required this.notification,
    required this.role,
    required this.onTap,
  });

  final AppNotification notification;
  final UserRole role;
  final VoidCallback onTap;

  static IconData iconFor(String type) => switch (type) {
    'new_message' => Icons.chat_bubble_outline_rounded,
    'call_missed' => Icons.phone_missed_rounded,
    'review_received' || 'review_updated' => Icons.star_outline_rounded,
    'topup_succeeded' ||
    'withdrawal_paid' ||
    'withdrawal_rejected' ||
    'withdrawal_transfer_failed' => Icons.account_balance_wallet_outlined,
    'verification_approved' ||
    'verification_rejected' ||
    'credential_update_approved' ||
    'credential_update_rejected' => Icons.verified_outlined,
    'dispute_opened' ||
    'dispute_resolved' ||
    'dispute_dismissed' ||
    'report_resolved' => Icons.gavel_rounded,
    'instant_request_incoming' => Icons.bolt_rounded,
    'new_lawyer_fee_started' ||
    'new_lawyer_fee_ending' ||
    'new_lawyer_fee_ended' ||
    'fee_promotion_joined' ||
    'fee_promotion_ending' ||
    'fee_promotion_ended' => Icons.percent_rounded,
    'voucher_granted' => Icons.confirmation_number_outlined,
    _ => Icons.event_note_outlined,
  };

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final p = context.palette;
    final theme = Theme.of(context);
    final unread = !notification.isRead;
    return InkWell(
      key: Key('notification.${notification.id}'),
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(
          horizontal: Space.page,
          vertical: Space.sm,
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: unread ? p.brandSoft : p.surfaceMuted,
                shape: BoxShape.circle,
              ),
              child: Icon(
                iconFor(notification.type),
                size: 22,
                color: unread ? p.brand : p.textSecondary,
              ),
            ),
            const SizedBox(width: Space.sm),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    notificationText(
                      notification,
                      languageCode: l10n.localeName,
                      role: role,
                    ),
                    style: theme.textTheme.bodyMedium?.copyWith(
                      fontWeight: unread ? FontWeight.w600 : FontWeight.w400,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    formatDateTime(notification.createdAt),
                    style: theme.textTheme.bodySmall,
                  ),
                ],
              ),
            ),
            if (unread)
              Container(
                margin: const EdgeInsets.only(left: Space.xs, top: 6),
                width: 9,
                height: 9,
                decoration: BoxDecoration(
                  color: p.brand,
                  shape: BoxShape.circle,
                ),
              ),
          ],
        ),
      ),
    );
  }
}
