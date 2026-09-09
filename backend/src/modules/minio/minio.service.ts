import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as Minio from 'minio';
import { Readable } from 'stream';

// Prefix duy nhất trong bucket được set policy public-read (xem
// onModuleInit) — avatar không nhạy cảm như tài liệu pháp lý nên không cần
// presigned URL tạm thời, dùng thẳng URL cố định cho đơn giản/ổn định.
export const AVATAR_OBJECT_PREFIX = 'avatars/';

@Injectable()
export class MinioService implements OnModuleInit {
  private readonly logger = new Logger(MinioService.name);
  private readonly internalClient: Minio.Client;
  private readonly publicClient: Minio.Client;
  private readonly bucketName: string;
  private readonly publicEndpoint: string;
  private readonly publicPort: number;
  private readonly publicUseSSL: boolean;

  constructor(private readonly configService: ConfigService) {
    this.bucketName = this.configService.getOrThrow<string>('MINIO_BUCKET');

    const accessKey = this.configService.getOrThrow<string>('MINIO_ACCESS_KEY');
    const secretKey = this.configService.getOrThrow<string>('MINIO_SECRET_KEY');
    const region =
      this.configService.get<string>('MINIO_REGION') ?? 'us-east-1';

    this.internalClient = new Minio.Client({
      endPoint: this.configService.getOrThrow<string>('MINIO_ENDPOINT'),
      port: Number(this.configService.getOrThrow<string>('MINIO_PORT')),
      useSSL: this.configService.get<string>('MINIO_USE_SSL') === 'true',
      accessKey,
      secretKey,
      region,
    });

    this.publicEndpoint = this.configService.getOrThrow<string>(
      'MINIO_PUBLIC_ENDPOINT',
    );
    this.publicPort = Number(
      this.configService.getOrThrow<string>('MINIO_PUBLIC_PORT'),
    );
    this.publicUseSSL =
      this.configService.get<string>('MINIO_PUBLIC_USE_SSL') === 'true';

    this.publicClient = new Minio.Client({
      endPoint: this.publicEndpoint,
      port: this.publicPort,
      useSSL: this.publicUseSSL,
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
  }

  // URL cố định (không presign) cho object công khai — CHỈ dùng cho object
  // nằm trong AVATAR_OBJECT_PREFIX (đã set bucket policy public-read ở
  // onModuleInit); dùng cho object khác (document...) sẽ trả về link 403.
  getPublicUrl(objectKey: string): string {
    const protocol = this.publicUseSSL ? 'https' : 'http';
    return `${protocol}://${this.publicEndpoint}:${this.publicPort}/${this.bucketName}/${objectKey}`;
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

  async getPresignedGetUrl(
    objectKey: string,
    expiryInSeconds = 60 * 5,
    responseContentType?: string,
  ): Promise<string> {
    if (responseContentType) {
      return this.publicClient.presignedGetObject(
        this.bucketName,
        objectKey,
        expiryInSeconds,
        {
          'response-content-type': responseContentType,
        },
      );
    }

    return this.publicClient.presignedGetObject(
      this.bucketName,
      objectKey,
      expiryInSeconds,
    );
  }
}
