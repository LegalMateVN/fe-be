import { t } from '../../i18n/messages';
import { MessageAttachment } from './schemas/consultation-message.schema';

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
