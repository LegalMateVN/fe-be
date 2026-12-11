import '../l10n/notification_texts.dart';
import '../models/account.dart';
import '../models/auth_user.dart';
import 'format.dart';
import 'new_lawyer_fee.dart';

// The sentence of a notification, as notificationText + notificationParams
// in the web's notification bell: a few types read differently with their
// data, times and amounts are formatted on the device.
String notificationText(
  AppNotification notification, {
  required String languageCode,
  required UserRole role,
}) {
  final data = notification.data;
  final String key;
  if (notification.type == 'review_updated' &&
      data['rating'] == data['previousRating']) {
    key = 'reviewCommentUpdated';
  } else if (notification.type == 'consultation_cancelled' &&
      data['byAdmin'] == true) {
    key = 'consultationCancelledByAdmin';
  } else if (notification.type == 'consultation_cancelled' &&
      data['noShow'] == true) {
    key = role == UserRole.lawyer
        ? 'consultationNoShowLawyer'
        : 'consultationNoShowClient';
  } else if (notification.type == 'fee_promotion_joined' &&
      data['maxConsultations'] is num) {
    // A fee programme with a limit says how many consultations it covers.
    key = 'feePromotionJoinedLimited';
  } else {
    key = notificationTextKeys[notification.type] ?? 'generic';
  }

  final params = <String, String>{
    for (final entry in data.entries)
      if (entry.value != null) entry.key: '${entry.value}',
  };
  final startAt = DateTime.tryParse('${data['startAt'] ?? ''}');
  if (startAt != null) params['startAt'] = formatDateTime(startAt);
  // The new-lawyer fee's end, "14:00 12/12" like the home card.
  final endsAt = DateTime.tryParse('${data['endsAt'] ?? ''}');
  if (endsAt != null) params['endsAt'] = formatFeeEnd(endsAt);
  // A handed-out voucher: "50.000 ₫" or "10%".
  final discountValue = data['discountValue'];
  if (notification.type == 'voucher_granted' && discountValue is num) {
    params['discount'] = data['discountType'] == 'percent'
        ? '${discountValue.toInt()}%'
        : formatVnd(discountValue.toInt(), languageCode);
  }
  final amount = data['amount'];
  if (amount is num) params['amount'] = formatVnd(amount.toInt(), languageCode);

  return notificationTemplate(key, languageCode).replaceAllMapped(
    RegExp(r'\{(\w+)\}'),
    (match) => params[match[1]] ?? match[0]!,
  );
}
