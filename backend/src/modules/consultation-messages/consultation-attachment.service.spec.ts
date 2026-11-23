import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Model } from 'mongoose';
import { MinioService } from '../minio/minio.service';
import {
  ConsultationAttachmentService,
  MAX_CONSULTATION_ATTACHMENT_SIZE,
} from './consultation-attachment.service';
import { ConsultationMessage } from './schemas/consultation-message.schema';

const PNG = Buffer.from('89504e470d0a1a0a0000000d', 'hex');
const HTML = Buffer.from('<html><script>alert(1)</script></html>');

const fileOf = (buffer: Buffer, name = 'anh.png', size = buffer.length) =>
  ({
    buffer,
    originalname: name,
    size,
    mimetype: 'image/png',
  }) as Express.Multer.File;

describe('ConsultationAttachmentService', () => {
  let uploaded: { objectKey: string; mimeType: string }[];
  let removed: string[];
  let minio: MinioService;
  let found: {
    attachments: { objectKey: string; mimeType: string; fileName: string }[];
  } | null;
  let service: ConsultationAttachmentService;

  beforeEach(() => {
    uploaded = [];
    removed = [];
    found = null;
    minio = {
      uploadBuffer: (params: { objectKey: string; mimeType: string }) => {
        uploaded.push(params);
        return Promise.resolve();
      },
      removeObject: (objectKey: string) => {
        removed.push(objectKey);
        return Promise.resolve();
      },
      getObjectBuffer: () => Promise.resolve(PNG),
      signFileAccessToken: (payload: Record<string, unknown>) =>
        JSON.stringify(payload),
      verifyFileAccessToken: (token: string) => JSON.parse(token) as unknown,
    } as unknown as MinioService;
    const messages = {
      findOne: () => ({ exec: () => Promise.resolve(found) }),
    } as unknown as Model<ConsultationMessage>;
    service = new ConsultationAttachmentService(messages, minio, {
      getOrThrow: () => 'http://backend.test',
    } as unknown as ConfigService);
  });

  describe('store', () => {
    it('keys the object by conversation and keeps a snapshot of the file', async () => {
      const attachment = await service.store(42, fileOf(PNG), 'Hợp đồng.png');

      expect(attachment.objectKey).toMatch(
        /^consultation-attachments\/42\/[0-9a-f-]+\.png$/,
      );
      expect(attachment).toMatchObject({
        fileName: 'Hợp đồng.png',
        mimeType: 'image/png',
        size: PNG.length,
      });
      expect(uploaded).toEqual([
        { objectKey: attachment.objectKey, buffer: PNG, mimeType: 'image/png' },
      ]);
    });

    // The whole point of checking the content: a renamed file would
    // otherwise be stored and later opened by the other side.
    it('refuses a file whose bytes are not one of the allowed types', async () => {
      await expect(
        service.store(1, fileOf(HTML, 'anh.png'), 'anh.png'),
      ).rejects.toThrow(BadRequestException);
      expect(uploaded).toHaveLength(0);
    });

    it.each([
      ['no file at all', undefined],
      ['an empty file', fileOf(Buffer.alloc(0), 'rong.png', 0)],
      [
        'a file over the ceiling',
        fileOf(PNG, 'to.png', MAX_CONSULTATION_ATTACHMENT_SIZE + 1),
      ],
    ])('refuses %s', async (_name, file) => {
      await expect(service.store(1, file, 'f.png')).rejects.toThrow(
        BadRequestException,
      );
      expect(uploaded).toHaveLength(0);
    });
  });

  describe('contentForToken', () => {
    const tokenFor = (payload: Record<string, unknown>) =>
      JSON.stringify(payload);
    const objectKey = 'consultation-attachments/7/abc.png';

    it('serves the file with the type and name recorded on the message', async () => {
      found = {
        attachments: [{ objectKey, mimeType: 'image/png', fileName: 'a.png' }],
      };

      await expect(
        service.contentForToken(
          tokenFor({ objectKey, purpose: 'consultation-attachment' }),
        ),
      ).resolves.toEqual({
        buffer: PNG,
        contentType: 'image/png',
        fileName: 'a.png',
      });
    });

    // One secret signs every kind of file token, so a token minted for an
    // avatar or a lawyer's document must not open a chat file.
    it('refuses a token signed for something else', async () => {
      found = {
        attachments: [{ objectKey, mimeType: 'image/png', fileName: 'a.png' }],
      };

      await expect(
        service.contentForToken(
          tokenFor({ objectKey, purpose: 'lawyer-document' }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('refuses a token for an object outside the chat prefix', async () => {
      await expect(
        service.contentForToken(
          tokenFor({
            objectKey: 'lawyer-docs/1/abc.png',
            purpose: 'consultation-attachment',
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    // A URL issued minutes before the retention cron ran.
    it('refuses a file whose message has gone', async () => {
      found = null;

      await expect(
        service.contentForToken(
          tokenFor({ objectKey, purpose: 'consultation-attachment' }),
        ),
      ).rejects.toThrow(ForbiddenException);
    });

    it('refuses an unreadable token', async () => {
      await expect(service.contentForToken('nonsense')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  // The cron deletes files before the messages; a file already gone must
  // not stop the rest of the batch.
  it('keeps deleting after an object that is no longer there', async () => {
    minio.removeObject = (objectKey: string) => {
      if (objectKey === 'b') return Promise.reject(new Error('NoSuchKey'));
      removed.push(objectKey);
      return Promise.resolve();
    };

    await service.removeObjects(['a', 'b', 'c']);

    expect(removed).toEqual(['a', 'c']);
  });
});
