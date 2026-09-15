import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { MinioService } from './minio.service';

@Module({
  imports: [
    // Signs/verifies tokens for MinioService.signFileAccessToken — shares
    // JWT_SECRET with AuthModule but does NOT share JWT_EXPIRES_IN (that's
    // the login session's lifetime, many days long; a file-access token
    // must be short-lived, see the expirySeconds passed manually at each
    // sign() call).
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
