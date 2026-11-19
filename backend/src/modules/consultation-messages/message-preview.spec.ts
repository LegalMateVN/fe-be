import { previewOfAttachments } from './message-preview';
import { MessageAttachment } from './schemas/consultation-message.schema';

const file = (fileName: string, mimeType: string): MessageAttachment => ({
  objectKey: `consultation-files/${fileName}`,
  fileName,
  mimeType,
  size: 1024,
});

const PHOTO = file('istockphoto-1151557689-612x612.jpg', 'image/jpeg');
const SCAN = file('mat-truoc.png', 'image/png');
const CONTRACT = file('hop-dong-thue-nha.pdf', 'application/pdf');

describe('previewOfAttachments', () => {
  it('shows what was typed, whatever came with it', () => {
    expect(previewOfAttachments('Anh xem giúp em hợp đồng này', [PHOTO])).toBe(
      'Anh xem giúp em hợp đồng này',
    );
  });

  // The point of the whole helper: a name the sender picked tells the
  // reader nothing.
  it('reads a photo by its kind, not by its file name', () => {
    expect(previewOfAttachments('', [PHOTO])).toBe('Đã gửi 1 ảnh');
  });

  it('counts several of the same kind', () => {
    expect(previewOfAttachments('', [PHOTO, SCAN])).toBe('Đã gửi 2 ảnh');
    expect(previewOfAttachments('', [CONTRACT])).toBe('Đã gửi 1 tệp');
  });

  // "2 ảnh" would be a lie about the contract, so the word that covers
  // both wins.
  it('calls a mixed message files', () => {
    expect(previewOfAttachments('', [PHOTO, CONTRACT])).toBe('Đã gửi 2 tệp');
  });

  // A text message, or one whose files were deleted when their retention
  // ran out (§7), has nothing to preview.
  it.each([null, []])('has nothing to say about %p attachments', (files) => {
    expect(previewOfAttachments('', files)).toBe('');
  });

  it('calls a voice clip a voice message', () => {
    expect(previewOfAttachments('', [file('voice.webm', 'audio/webm')])).toBe(
      'Tin nhắn thoại',
    );
  });
});
