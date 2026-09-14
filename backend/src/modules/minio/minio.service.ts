import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as Minio from 'minio';
import { Readable } from 'stream';

// Prefix duy nhất trong bucket được set policy public-read (xem
// onModuleInit) — avatar không nhạy cảm như tài liệu pháp lý nên không cần
// presigned URL tạm thời, dùng thẳng URL cố định cho đơn giản/ổn định.
export const AVATAR_OBJECT_PREFIX = 'avatars/';

// File đính kèm chat được upload lên đây NGAY lúc đính kèm (trước khi biết
// người dùng có bấm gửi hay không — xem ChatAttachmentService.uploadAttachment).
// Nếu gửi thành công, ChatAttachmentService.commitAttachment move nó ra khỏi
// prefix này; nếu bị bỏ dở (không gửi/đóng tab), object mãi nằm ở đây —
// STAGING_LIFECYCLE_EXPIRATION_DAYS bên dưới (áp qua setBucketLifecycle ở
// onModuleInit) tự dọn dùm sau X ngày, không cần cron job riêng ở app.
export const CHAT_ATTACHMENT_STAGING_PREFIX = 'chat-attachments/staging/';
// Đủ rộng cho người dùng đính kèm rồi để đó vài ngày mới gửi — quá ngắn sẽ
// khiến file bị dọn TRƯỚC khi họ kịp bấm gửi (xem lỗi "hết hạn" ở
// ChatAttachmentService.commitAttachment).
const STAGING_LIFECYCLE_EXPIRATION_DAYS = 2;

// Nơi attachment được move tới khi tin nhắn gửi thành công (xem
// ChatAttachmentService.commitAttachment) — nằm NGOÀI phạm vi
// CHAT_ATTACHMENT_STAGING_PREFIX nên không bao giờ bị lifecycle rule ở trên
// đụng tới, dù tin nhắn đó có tồn tại bao lâu.
export const CHAT_ATTACHMENT_COMMITTED_PREFIX = 'chat-attachments/committed/';

// File .docx sinh ra từ câu trả lời AI lúc người dùng bấm "Xuất sang tài
// liệu" (xem ChatMessageExportService.getExportUrl) — KHÔNG có bước "commit"
// như chat attachment, luôn sinh lại mới mỗi lần bấm nên object ở đây không
// bao giờ được tham chiếu lâu dài. EXPORT_LIFECYCLE_EXPIRATION_DAYS bên dưới
// tự dọn, đủ dài để 1 request tải về/mở Google Docs Viewer kịp hoàn tất.
export const CHAT_EXPORT_PREFIX = 'chat-exports/';
const EXPORT_LIFECYCLE_EXPIRATION_DAYS = 1;

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private readonly internalClient: Minio.Client;
  private readonly bucketName: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly jwtService: JwtService,
  ) {
    this.bucketName = this.configService.getOrThrow<string>('MINIO_BUCKET');

    const accessKey = this.configService.getOrThrow<string>('MINIO_ACCESS_KEY');
    const secretKey = this.configService.getOrThrow<string>('MINIO_SECRET_KEY');
    const region =
      this.configService.get<string>('MINIO_REGION') ?? 'us-east-1';

    // Chỉ 1 client nội bộ (qua tên container trên Docker network) — MinIO tự
    // host không có endpoint public sẵn như AWS S3 nên không còn client
    // "public" riêng để tự ký presigned URL nữa (xem
    // signFileAccessToken/getObjectContentType: Backend tự stream lại bytes
    // qua endpoint public của chính nó thay vì đưa thẳng URL MinIO cho FE).
    this.internalClient = new Minio.Client({
      endPoint: this.configService.getOrThrow<string>('MINIO_ENDPOINT'),
      port: Number(this.configService.getOrThrow<string>('MINIO_PORT')),
      useSSL: this.configService.get<string>('MINIO_USE_SSL') === 'true',
      accessKey,
      secretKey,
      region,
    });
  }

  async onModuleInit(): Promise<void> {
    const exists = await this.internalClient.bucketExists(this.bucketName);

    if (!exists) {
      await this.internalClient.makeBucket(this.bucketName);
      this.logger.log(`Created MinIO bucket=${this.bucketName}`);
    } else {
      this.logger.log(`MinIO bucket ready=${this.bucketName}`);
    }

    // Idempotent — set lại policy mỗi lần khởi động app không có tác dụng
    // phụ gì (chỉ ghi đè bằng chính nội dung cũ), đảm bảo bucket luôn đúng
    // policy kể cả khi ai đó lỡ đổi tay qua MinIO console.
    await this.internalClient.setBucketPolicy(
      this.bucketName,
      JSON.stringify({
        Version: '2012-10-17',
        Statement: [
          {
            Effect: 'Allow',
            Principal: { AWS: ['*'] },
            Action: ['s3:GetObject'],
            Resource: [
              `arn:aws:s3:::${this.bucketName}/${AVATAR_OBJECT_PREFIX}*`,
            ],
          },
        ],
      }),
    );

    // Idempotent như policy ở trên — setBucketLifecycle GHI ĐÈ toàn bộ config
    // (không cộng dồn rule), nên chỉ set đúng 1 rule duy nhất app cần: tự xoá
    // rác ở CHAT_ATTACHMENT_STAGING_PREFIX (xem giải thích ở khai báo hằng số
    // đó). Nếu sau này cần thêm rule khác, sửa TẠI ĐÂY (danh sách Rule dưới)
    // chứ không phải gọi setBucketLifecycle lần 2 ở nơi khác — lần gọi sau sẽ
    // xoá mất rule của lần trước.
    await this.internalClient.setBucketLifecycle(this.bucketName, {
      Rule: [
        {
          ID: 'expire-chat-attachment-staging',
          Status: 'Enabled',
          Prefix: CHAT_ATTACHMENT_STAGING_PREFIX,
          Expiration: { Days: STAGING_LIFECYCLE_EXPIRATION_DAYS },
        },
        {
          ID: 'expire-chat-exports',
          Status: 'Enabled',
          Prefix: CHAT_EXPORT_PREFIX,
          Expiration: { Days: EXPORT_LIFECYCLE_EXPIRATION_DAYS },
        },
      ],
    });
  }

  // Dùng để "chốt" 1 file khỏi CHAT_ATTACHMENT_STAGING_PREFIX khi tin nhắn
  // đính kèm nó gửi thành công (xem ChatAttachmentService.commitAttachment) —
  // move = copy sang objectKey đích rồi xoá bản gốc, để object không còn nằm
  // trong phạm vi prefix mà lifecycle rule sẽ tự xoá theo tuổi.
  //
  // Nguồn không còn tồn tại (đã bị lifecycle dọn vì để quá lâu KHÔNG gửi,
  // hoặc lỡ gọi move 2 lần) ném lỗi thật từ S3 với code "NoSuchKey" — đã test
  // trực tiếp với MinIO đang chạy để xác nhận đúng code này (không phải suy
  // đoán từ tài liệu S3), caller (ChatAttachmentService) bắt lỗi này để báo
  // người dùng "file đã hết hạn" thay vì lỗi hệ thống chung.
  async moveObject(
    sourceObjectKey: string,
    destObjectKey: string,
  ): Promise<void> {
    await this.internalClient.copyObject(
      this.bucketName,
      destObjectKey,
      `/${this.bucketName}/${sourceObjectKey}`,
    );
    await this.removeObject(sourceObjectKey);
  }

  async uploadBuffer(params: {
    objectKey: string;
    buffer: Buffer;
    mimeType: string;
  }): Promise<void> {
    await this.internalClient.putObject(
      this.bucketName,
      params.objectKey,
      params.buffer,
      params.buffer.length,
      {
        'Content-Type': params.mimeType,
      },
    );

    this.logger.log(`Uploaded object to MinIO key=${params.objectKey}`);
  }

  // Dùng khi xóa vĩnh viễn 1 tài liệu đã xóa mềm — khác xóa mềm (không đụng
  // tới MinIO), thao tác này gỡ hẳn object khỏi kho lưu trữ nên không thể
  // khôi phục lại được nữa.
  async removeObject(objectKey: string): Promise<void> {
    await this.internalClient.removeObject(this.bucketName, objectKey);
    this.logger.log(`Removed object from MinIO key=${objectKey}`);
  }

  // Dùng trước khi restore 1 tài liệu đã xóa: file gốc thường vẫn còn (xóa
  // mềm không đụng tới MinIO) nhưng vẫn kiểm tra lại để tránh trường hợp
  // hiếm (xóa tay, thay đổi bucket,...) khiến việc khôi phục âm thầm thất
  // bại giữa chừng thay vì báo lỗi rõ ràng ngay từ đầu.
  async objectExists(objectKey: string): Promise<boolean> {
    try {
      await this.internalClient.statObject(this.bucketName, objectKey);
      return true;
    } catch (error) {
      if ((error as { code?: string }).code === 'NotFound') {
        return false;
      }
      throw error;
    }
  }

  // Dùng để xem file docx ngay trên trình duyệt: FE tự render bằng
  // docx-preview nên cần bytes thật (fetch qua apiClient đã có sẵn JWT),
  // không dùng presigned URL công khai như PDF/TXT — tránh phải cấu hình
  // CORS cho MinIO chỉ để phục vụ 1 luồng xem file.
  async getObjectStream(objectKey: string): Promise<Readable> {
    return this.internalClient.getObject(this.bucketName, objectKey);
  }

  // Dùng khi cần toàn bộ bytes trong bộ nhớ (vd đưa cho LibreOffice convert
  // sang PDF) thay vì stream thẳng ra HTTP response như getObjectStream.
  async getObjectBuffer(objectKey: string): Promise<Buffer> {
    const stream = await this.getObjectStream(objectKey);
    const chunks: Buffer[] = [];

    for await (const chunk of stream) {
      chunks.push(chunk as Buffer);
    }

    return Buffer.concat(chunks);
  }

  // Ký token cho các endpoint public mới (documents/raw-file,
  // chats/attachments/raw-file, avatar) — token này do CHÍNH BACKEND ký (JWT,
  // JWT_SECRET), không phải MinIO ký, nên URL trả về trỏ vào domain Backend
  // (đã có sẵn qua reverse proxy/domain thật) thay vì domain/IP của MinIO.
  // MinIO tự host không có sẵn 1 endpoint public như AWS S3
  // (s3.amazonaws.com) nên không thể chỉ dựa vào presigned URL của MinIO như
  // cách làm thông thường với S3 — phải để Backend đứng ra "ký hộ" và tự
  // stream lại bytes (xem *-public.controller.ts của từng module).
  signFileAccessToken(
    payload: Record<string, unknown>,
    expirySeconds: number,
  ): string {
    return this.jwtService.sign(payload, { expiresIn: expirySeconds });
  }

  // Ném JsonWebTokenError/TokenExpiredError (từ jsonwebtoken) nếu token sai
  // chữ ký hoặc hết hạn — nơi gọi tự bắt và quy về 401/403 phù hợp ngữ cảnh.
  verifyFileAccessToken<T extends object>(token: string): T {
    return this.jwtService.verify<T>(token);
  }

  // Dùng cho endpoint public stream lại 1 object mà không tra DB được (chỉ có
  // objectKey từ token, vd chat attachment) — Content-Type đã lưu làm object
  // metadata ngay lúc uploadBuffer(), đọc lại qua statObject thay vì đoán từ
  // đuôi file.
  async getObjectContentType(objectKey: string): Promise<string | undefined> {
    const stat = await this.internalClient.statObject(
      this.bucketName,
      objectKey,
    );
    const metaData = stat.metaData as Record<string, string> | undefined;
    return metaData?.['content-type'];
  }
}
