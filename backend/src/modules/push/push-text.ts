import { NotificationType } from '../notification/enums/notification-type.enum';

// The words iOS shows by itself (Android words every notification in the
// app, from the same texts as the bell). Deliberately general: a lock
// screen is no place for a client's name or the subject of a consultation,
// the same rule a similar system's chat push follows.
type Topic =
  | 'message'
  | 'call'
  | 'booking'
  | 'wallet'
  | 'review'
  | 'report'
  | 'account'
  | 'fee'
  | 'voucher';

const TOPIC_OF: Partial<Record<NotificationType, Topic>> = {
  [NotificationType.NEW_MESSAGE]: 'message',
  [NotificationType.CALL_MISSED]: 'call',
  [NotificationType.REVIEW_RECEIVED]: 'review',
  [NotificationType.REVIEW_UPDATED]: 'review',
  [NotificationType.REPORT_SUBMITTED]: 'report',
  [NotificationType.REPORT_RESOLVED]: 'report',
  [NotificationType.DISPUTE_OPENED]: 'report',
  [NotificationType.DISPUTE_RESOLVED]: 'report',
  [NotificationType.DISPUTE_DISMISSED]: 'report',
  [NotificationType.TOPUP_SUCCEEDED]: 'wallet',
  [NotificationType.WITHDRAWAL_PAID]: 'wallet',
  [NotificationType.WITHDRAWAL_REJECTED]: 'wallet',
  [NotificationType.WITHDRAWAL_TRANSFER_FAILED]: 'wallet',
  [NotificationType.WITHDRAWAL_REQUESTED]: 'wallet',
  [NotificationType.WITHDRAWAL_PAYOUT_FAILED]: 'wallet',
  [NotificationType.VERIFICATION_APPROVED]: 'account',
  [NotificationType.VERIFICATION_REJECTED]: 'account',
  [NotificationType.CREDENTIAL_UPDATE_APPROVED]: 'account',
  [NotificationType.CREDENTIAL_UPDATE_REJECTED]: 'account',
  [NotificationType.NEW_LAWYER_FEE_STARTED]: 'fee',
  [NotificationType.NEW_LAWYER_FEE_ENDING]: 'fee',
  [NotificationType.NEW_LAWYER_FEE_ENDED]: 'fee',
  [NotificationType.FEE_PROMOTION_JOINED]: 'fee',
  [NotificationType.FEE_PROMOTION_ENDING]: 'fee',
  [NotificationType.FEE_PROMOTION_ENDED]: 'fee',
  [NotificationType.VOUCHER_GRANTED]: 'voucher',
};

const TEXTS: Record<
  'vi' | 'en',
  Record<Topic, string> & { callIncoming: string }
> = {
  vi: {
    message: 'Bạn có tin nhắn mới.',
    call: 'Bạn có một cuộc gọi nhỡ.',
    booking: 'Lịch tư vấn của bạn có cập nhật mới.',
    wallet: 'Ví của bạn có cập nhật mới.',
    review: 'Bạn có đánh giá mới.',
    report: 'Báo cáo hoặc khiếu nại của bạn có cập nhật mới.',
    account: 'Hồ sơ của bạn có cập nhật mới.',
    fee: 'Phí nền tảng của bạn có thông tin mới.',
    voucher: 'Bạn vừa nhận được voucher mới.',
    callIncoming: 'Bạn có cuộc gọi đến.',
  },
  en: {
    message: 'You have a new message.',
    call: 'You have a missed call.',
    booking: 'Your consultation has an update.',
    wallet: 'Your wallet has an update.',
    review: 'You have a new review.',
    report: 'Your report or dispute has an update.',
    account: 'Your profile has an update.',
    fee: 'There is news about your platform fee.',
    voucher: 'You have a new voucher.',
    callIncoming: 'You have an incoming call.',
  },
};

const lang = (language: string): 'vi' | 'en' =>
  language === 'en' ? 'en' : 'vi';

export function notificationAlert(
  type: string,
  language: string,
): { title: string; body: string } {
  const topic = TOPIC_OF[type as NotificationType] ?? 'booking';
  return { title: 'LegalMateVN', body: TEXTS[lang(language)][topic] };
}

export function incomingCallAlert(language: string): {
  title: string;
  body: string;
} {
  return { title: 'LegalMateVN', body: TEXTS[lang(language)].callIncoming };
}
