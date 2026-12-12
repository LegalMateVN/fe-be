// The texts of in-app notifications, copied from the web's translations
// ("notification.<key>" in frontend/lib/i18n/translations.ts) with their
// {placeholders}: the backend only sends the type and the data.

// Backend NotificationType → text key.
const notificationTextKeys = {
  'lawyer_verification_submitted': 'lawyerVerificationSubmitted',
  'verification_approved': 'verificationApproved',
  'verification_rejected': 'verificationRejected',
  'lawyer_credential_update_submitted': 'lawyerCredentialUpdateSubmitted',
  'credential_update_approved': 'credentialUpdateApproved',
  'credential_update_rejected': 'credentialUpdateRejected',
  'consultation_requested': 'consultationRequested',
  'instant_request_incoming': 'instantRequestIncoming',
  'consultation_confirmed': 'consultationConfirmed',
  'consultation_rejected': 'consultationRejected',
  'consultation_expired': 'consultationExpired',
  'consultation_cancelled': 'consultationCancelled',
  'consultation_reminder': 'consultationReminder',
  'consultation_started': 'consultationStarted',
  'summary_required': 'summaryRequired',
  'consultation_ended': 'consultationEnded',
  'consultation_absence_reminder': 'consultationAbsenceReminder',
  'consultation_absence_cancellable': 'consultationAbsenceCancellable',
  'consultation_completed': 'consultationCompleted',
  'new_message': 'newMessage',
  'call_missed': 'callMissed',
  'review_received': 'reviewReceived',
  'review_updated': 'reviewUpdated',
  'report_submitted': 'reportSubmitted',
  'dispute_opened': 'disputeOpened',
  'dispute_resolved': 'disputeResolved',
  'dispute_dismissed': 'disputeDismissed',
  'report_resolved': 'reportResolved',
  'withdrawal_requested': 'withdrawalRequested',
  'withdrawal_payout_failed': 'withdrawalPayoutFailed',
  'topup_succeeded': 'topupSucceeded',
  'withdrawal_paid': 'withdrawalPaid',
  'withdrawal_rejected': 'withdrawalRejected',
  'withdrawal_transfer_failed': 'withdrawalTransferFailed',
  // The new-lawyer fee (accountant-voucher.md § B8 L1).
  'new_lawyer_fee_started': 'newLawyerFeeStarted',
  'new_lawyer_fee_ending': 'newLawyerFeeEnding',
  'new_lawyer_fee_ended': 'newLawyerFeeEnded',
  // Fee programmes (accountant-voucher.md § B8 L2).
  'fee_promotion_joined': 'feePromotionJoined',
  'fee_promotion_ending': 'feePromotionEnding',
  'fee_promotion_ended': 'feePromotionEnded',
  // A voucher the admin handed out (accountant-voucher.md § B4 step 3).
  'voucher_granted': 'voucherGranted',
};

const _vi = {
  'callMissed': 'Bạn có cuộc gọi nhỡ từ {name} trong buổi "{serviceName}".',
  'consultationCancelled':
      '{name} đã huỷ lịch hẹn "{serviceName}" lúc {startAt}.',
  'consultationCancelledByAdmin':
      'LegalMateVN đã huỷ lịch hẹn "{serviceName}" với {name} lúc {startAt}.',
  'consultationCompleted':
      'Luật sư {name} đã gửi kết quả tư vấn "{serviceName}".',
  'consultationConfirmed':
      'Luật sư {name} đã nhận lịch hẹn "{serviceName}" lúc {startAt}.',
  'consultationExpired': 'Luật sư {name} không phản hồi kịp lịch hẹn "{serviceName}" lúc {startAt}. Đã hoàn {amount} vào ví.',
  'consultationNoShowClient': 'Lịch hẹn "{serviceName}" bị huỷ vì luật sư {name} không vào phòng tư vấn. Bạn được hoàn {amount}.',
  'consultationNoShowLawyer': 'Lịch hẹn "{serviceName}" với {name} bị huỷ vì bạn không vào phòng tư vấn, khách đã được hoàn tiền.',
  'consultationRejected': 'Luật sư {name} đã từ chối lịch hẹn "{serviceName}" lúc {startAt}. Đã hoàn {amount} vào ví.',
  'consultationReminder':
      'Nhắc lịch: "{serviceName}" với {name} bắt đầu lúc {startAt}.',
  'consultationRequested':
      '{clientName} gửi yêu cầu đặt lịch "{serviceName}" lúc {startAt}.',
  'consultationStarted': 'Buổi tư vấn "{serviceName}" với {name} đã bắt đầu.',
  'credentialUpdateApproved':
      'Yêu cầu cập nhật chứng chỉ, giấy tờ của bạn đã được duyệt.',
  'credentialUpdateRejected':
      'Yêu cầu cập nhật chứng chỉ, giấy tờ bị từ chối: {reason}',
  'disputeDismissed': 'Khiếu nại về buổi tư vấn "{serviceName}" đã bị bác, thu nhập của luật sư được giữ nguyên.',
  'disputeOpened': '{name} khiếu nại buổi tư vấn "{serviceName}" với luật sư {lawyerName}. Thu nhập của phiên được giữ lại chờ xử lý.',
  'disputeResolved': 'Khiếu nại về buổi tư vấn "{serviceName}" đã được xử lý: hoàn {amount} cho khách hàng.',
  'generic': 'Bạn có một thông báo mới',
  'instantRequestIncoming':
      '{clientName} cần tư vấn ngay "{serviceName}". Nhận trước khi hết giờ.',
  'lawyerCredentialUpdateSubmitted':
      'Luật sư {lawyerName} gửi yêu cầu cập nhật chứng chỉ, giấy tờ.',
  'lawyerVerificationSubmitted':
      'Luật sư {lawyerName} vừa gửi hồ sơ chờ duyệt.',
  'newMessage': '{name} đã nhắn cho bạn trong buổi "{serviceName}".',
  'reportResolved':
      'Báo cáo của bạn về luật sư {lawyerName} đã được quản trị viên xử lý.',
  'reportSubmitted':
      '{name} báo cáo luật sư {lawyerName} về buổi tư vấn "{serviceName}".',
  'reviewCommentUpdated':
      '{name} đã sửa nhận xét về buổi tư vấn "{serviceName}".',
  'reviewReceived':
      '{name} đã đánh giá {rating} sao cho buổi tư vấn "{serviceName}".',
  'reviewUpdated': '{name} đã sửa đánh giá buổi tư vấn "{serviceName}": {previousRating} → {rating} sao.',
  'summaryRequired': 'Buổi tư vấn "{serviceName}" với {name} đã hết giờ. Hãy gửi kết quả tư vấn để hoàn thành phiên.',
  'consultationEnded': 'Buổi tư vấn "{serviceName}" với {name} đã kết thúc. Luật sư sẽ gửi kết quả tư vấn cho bạn.',
  'consultationAbsenceReminder': 'Buổi tư vấn "{serviceName}" với {name} đã bắt đầu nhưng bạn chưa nhắn tin hay gọi cho khách. Sau {minutes} phút nữa khách có thể huỷ và được hoàn tiền.',
  'consultationAbsenceCancellable': 'Luật sư {name} chưa có mặt trong buổi tư vấn "{serviceName}". Bạn có thể huỷ lịch hẹn và được hoàn 100%.',
  'topupSucceeded': 'Nạp {amount} vào ví qua {provider} thành công.',
  'verificationApproved': 'Hồ sơ luật sư của bạn đã được duyệt.',
  'verificationRejected': 'Hồ sơ luật sư của bạn bị từ chối: {reason}',
  'withdrawalPaid': 'Đã chuyển {amount} về tài khoản ngân hàng của bạn (mã giao dịch {reference}).',
  'withdrawalPayoutFailed': 'Lệnh chi {amount} cho {name} không thành công: {reason}. Yêu cầu đã quay lại hàng đợi.',
  'withdrawalRejected':
      'Yêu cầu rút {amount} bị từ chối: {reason}. Tiền đã được hoàn vào ví.',
  'withdrawalTransferFailed': 'Chưa chuyển được {amount} về tài khoản ngân hàng của bạn: {reason}. Yêu cầu vẫn đang chờ xử lý, tiền vẫn được giữ cho bạn. Nếu thông tin tài khoản sai, bạn có thể huỷ yêu cầu và tạo lại.',
  'withdrawalRequested': '{name} yêu cầu rút {amount}, đang chờ duyệt.',
  'newLawyerFeeStarted': 'Chào mừng bạn! Đến {endsAt}, phí nền tảng chỉ {percent}%. Sau thời điểm đó phí là {standardPercent}%.',
  'newLawyerFeeEnding': 'Ưu đãi phí {percent}% kết thúc lúc {endsAt}. Khách thuê trước thời điểm này vẫn tính {percent}%; sau đó phí là {standardPercent}%.',
  'newLawyerFeeEnded': 'Ưu đãi thành viên mới đã kết thúc. Phí nền tảng từ nay là {standardPercent}%.',
  'feePromotionJoined': 'Bạn được tham gia chương trình “{name}”: đến {endsAt}, phí nền tảng chỉ {percent}%. Sau đó phí là {standardPercent}%.',
  'feePromotionJoinedLimited': 'Bạn được tham gia chương trình “{name}”: đến {endsAt}, phí nền tảng chỉ {percent}% cho tối đa {maxConsultations} phiên. Sau đó phí là {standardPercent}%.',
  'feePromotionEnding': 'Chương trình “{name}” (phí {percent}%) kết thúc lúc {endsAt}. Khách thuê trước thời điểm này vẫn tính {percent}%; sau đó phí là {standardPercent}%.',
  'feePromotionEnded': 'Chương trình “{name}” đã kết thúc sớm. Các phiên khách đã thuê vẫn giữ phí {percent}%.',
  'voucherGranted': 'Bạn nhận được voucher “{name}”: giảm {discount}, dùng đến {endsAt}. Xem trong Ví voucher.',
};

const _en = {
  'callMissed': 'Missed call from {name} in "{serviceName}".',
  'consultationCancelled':
      '{name} cancelled the booking "{serviceName}" at {startAt}.',
  'consultationCancelledByAdmin': 'LegalMateVN cancelled the booking "{serviceName}" with {name} at {startAt}.',
  'consultationCompleted': '{name} sent the outcome of "{serviceName}".',
  'consultationConfirmed':
      '{name} accepted your booking "{serviceName}" at {startAt}.',
  'consultationExpired': '{name} did not answer your booking "{serviceName}" at {startAt} in time. {amount} was refunded to your wallet.',
  'consultationNoShowClient': 'The booking "{serviceName}" was cancelled because {name} never joined. You got {amount} back.',
  'consultationNoShowLawyer': 'The booking "{serviceName}" with {name} was cancelled because you never joined; the client was refunded.',
  'consultationRejected': '{name} declined your booking "{serviceName}" at {startAt}. {amount} was refunded to your wallet.',
  'consultationReminder':
      'Reminder: "{serviceName}" with {name} starts at {startAt}.',
  'consultationRequested':
      '{clientName} requested a booking for "{serviceName}" at {startAt}.',
  'consultationStarted':
      'Your consultation "{serviceName}" with {name} has started.',
  'credentialUpdateApproved': 'Your credential update has been approved.',
  'credentialUpdateRejected': 'Your credential update was rejected: {reason}',
  'disputeDismissed': 'The dispute about "{serviceName}" was dismissed; the lawyer keeps the earning.',
  'disputeOpened': '{name} disputed "{serviceName}" with lawyer {lawyerName}. The earning is on hold until it\'s decided.',
  'disputeResolved': 'The dispute about "{serviceName}" was decided: {amount} refunded to the client.',
  'generic': 'You have a new notification',
  'instantRequestIncoming': '{clientName} needs an instant consultation "{serviceName}". Accept it before time runs out.',
  'lawyerCredentialUpdateSubmitted':
      'Lawyer {lawyerName} requested a credential update.',
  'lawyerVerificationSubmitted':
      'Lawyer {lawyerName} submitted a profile for review.',
  'newMessage': '{name} sent you a message in "{serviceName}".',
  'reportResolved': 'An admin handled your report about lawyer {lawyerName}.',
  'reportSubmitted':
      '{name} reported lawyer {lawyerName} about "{serviceName}".',
  'reviewCommentUpdated': '{name} edited their comment on "{serviceName}".',
  'reviewReceived':
      '{name} rated the consultation "{serviceName}" {rating} stars.',
  'reviewUpdated': '{name} changed their review of "{serviceName}": {previousRating} → {rating} stars.',
  'summaryRequired': 'The consultation "{serviceName}" with {name} is over. Send the outcome to complete it.',
  'consultationEnded': 'Your consultation "{serviceName}" with {name} is over. The lawyer will send you the outcome.',
  'consultationAbsenceReminder': 'Your consultation "{serviceName}" with {name} has started but you have not messaged or called the client. In {minutes} minutes the client may cancel with a refund.',
  'consultationAbsenceCancellable': 'Lawyer {name} has not turned up for "{serviceName}". You may cancel with a 100% refund.',
  'topupSucceeded': 'Topped up {amount} via {provider}.',
  'verificationApproved': 'Your lawyer profile has been approved.',
  'verificationRejected': 'Your lawyer profile was rejected: {reason}',
  'withdrawalPaid':
      'Transferred {amount} to your bank account (reference {reference}).',
  'withdrawalPayoutFailed': 'The {amount} payout to {name} failed: {reason}. The request is back in the queue.',
  'withdrawalRejected': 'Your {amount} withdrawal was refused: {reason}. The money is back in your wallet.',
  'withdrawalTransferFailed': 'We could not transfer {amount} to your bank account yet: {reason}. Your request is still waiting and the money is kept for you. If the account details are wrong, you can cancel the request and make a new one.',
  'withdrawalRequested':
      '{name} asked to withdraw {amount}; it is waiting for approval.',
  'newLawyerFeeStarted': 'Welcome! Until {endsAt}, the platform fee is only {percent}%. After that it is {standardPercent}%.',
  'newLawyerFeeEnding': 'Your {percent}% fee ends at {endsAt}. Clients who hire you before then are still charged {percent}%; after that the fee is {standardPercent}%.',
  'newLawyerFeeEnded': 'Your new-member offer has ended. The platform fee is now {standardPercent}%.',
  'feePromotionJoined': 'You are in “{name}”: until {endsAt}, the platform fee is only {percent}%. After that it is {standardPercent}%.',
  'feePromotionJoinedLimited': 'You are in “{name}”: until {endsAt}, the platform fee is only {percent}% for up to {maxConsultations} consultations. After that it is {standardPercent}%.',
  'feePromotionEnding': '“{name}” ({percent}% fee) ends at {endsAt}. Clients who hire you before then are still charged {percent}%; after that the fee is {standardPercent}%.',
  'feePromotionEnded': '“{name}” has ended early. Consultations already booked keep their {percent}% fee.',
  'voucherGranted': 'You got the voucher “{name}”: {discount} off, use it by {endsAt}. See My vouchers.',
};

String notificationTemplate(String key, String languageCode) =>
    (languageCode == 'en' ? _en : _vi)[key] ??
    (languageCode == 'en' ? _en : _vi)['generic']!;
