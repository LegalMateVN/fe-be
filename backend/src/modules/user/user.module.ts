import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MinioModule } from '../minio/minio.module';
import { AvatarPublicController } from './avatar-public.controller';
import { User } from './entities/user.entity';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [TypeOrmModule.forFeature([User]), MinioModule],
  controllers: [UserController, AvatarPublicController],
  providers: [UserService],
  exports: [UserService],
})
export class UserModule {}
