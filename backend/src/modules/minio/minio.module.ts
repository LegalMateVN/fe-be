import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MinioService } from './minio.service';

@Module({
  imports: [
    // Ký/xác thực token cho MinioService.signFileAccessToken — dùng chung
    // JWT_SECRET với AuthModule nhưng KHÔNG dùng chung JWT_EXPIRES_IN (đó là
    // hạn phiên đăng nhập, dài ngày; token truy cập file phải ngắn hạn, xem
    // expirySeconds truyền tay ở từng lời gọi sign()).
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  providers: [MinioService],
  exports: [MinioService],
})
export class MinioModule {}
