import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ApiTags } from '@nestjs/swagger';
import { AVATAR_OBJECT_PREFIX, MinioService } from '../minio/minio.service';

// A SEPARATE controller, NO @UseGuards — UserController applies
// JwtAuthGuard at the class level, so a single route inside it can't be
// made public. An avatar is already considered "not sensitive" (see
// AVATAR_OBJECT_PREFIX), so this route is fully public, with no need for
// a time-limited signed token like document/chat-attachment — the file
// name is a random, unguessable UUID.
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
