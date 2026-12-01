import { t } from '../../i18n/messages';
import { CallOutcome } from '../consultation-call/enums/call.enums';
import {
  MessageAttachment,
  MessageCall,
} from './schemas/consultation-message.schema';

// The one line the inbox shows under a name: what the person wrote, or —
// when they wrote nothing — what they sent.
//
// A file name is no preview. "istockphoto-1151557689-612x612.jpg" says
// less than "Đã gửi 1 ảnh", and a name the sender chose is the one thing
// in a thread the reader has never seen before. So the line is built from
// the kind and the count instead, the way a chat app does it, and the
// backend builds it so the inbox, the dock and anything else reading a
// thread all read the same sentence.
export function previewOfAttachments(
  content: string,
  attachments: MessageAttachment[] | null,
): string {
  if (content) return content;
  const files = attachments ?? [];
  if (files.length === 0) return '';
  if (files.every((file) => file.mimeType.startsWith('audio/'))) {
    return t('message.voiceSent');
  }
  // "Ảnh" only when every file is one: a message carrying a photo and a
  // contract is "2 tệp", which covers both, rather than claiming two
  // photos.
  const images = files.filter((file) => file.mimeType.startsWith('image/'));
  const allImages = images.length === files.length;
  const key = allImages
    ? files.length === 1
      ? 'message.imageSent'
      : 'message.imagesSent'
    : files.length === 1
      ? 'message.fileSent'
      : 'message.filesSent';
  return t(key, { count: files.length });
}

// "12 phút 30 giây", "45 giây": how long a call lasted.
export function callDurationText(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return t('message.durationSeconds', { seconds: rest });
  if (rest === 0) return t('message.durationMinutes', { minutes });
  return t('message.durationMinutesSeconds', { minutes, seconds: rest });
}

// The inbox line for a call, as the viewer sees it: a call they missed is
// "Missed call", the same call is "No answer" to the one who made it.
export function previewOfCall(call: MessageCall, mine: boolean): string {
  switch (call.outcome) {
    case CallOutcome.ANSWERED:
      return t('message.callAnswered', {
        duration: callDurationText(call.durationSeconds),
      });
    case CallOutcome.DECLINED:
      return mine ? t('message.callDeclined') : t('message.callDeclinedByYou');
    case CallOutcome.MISSED:
      return mine ? t('message.callNoAnswer') : t('message.callMissed');
  }
}
