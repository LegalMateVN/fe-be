import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { AVATAR_OBJECT_PREFIX, MinioService } from '../minio/minio.service';

// Controller RIÊNG, KHÔNG @UseGuards — UserController áp JwtAuthGuard ở mức
// class nên không mở public được 1 route lẻ trong đó. Avatar vốn đã được
// coi là "không nhạy cảm" (xem AVATAR_OBJECT_PREFIX) nên route này public
// hoàn toàn, không cần ký token có hạn dùng như document/chat-attachment —
// tên file là 1 UUID ngẫu nhiên, không đoán được.
@ApiTags('users')
@Controller('avatars')
export class AvatarPublicController {
  constructor(private readonly minioService: MinioService) {}

  @Get(':fileName')
  async getAvatar(
    @Param('fileName') fileName: string,
    @Res() res: Response,
  ): Promise<void> {
    const objectKey = `${AVATAR_OBJECT_PREFIX}${fileName}`;

    const [stream, contentType] = await Promise.all([
      this.minioService.getObjectStream(objectKey),
      this.minioService.getObjectContentType(objectKey),
    ]);

    if (contentType) {
      res.setHeader('Content-Type', contentType);
    }
    stream.pipe(res);
  }
}
