import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { MinioModule } from '../minio/minio.module';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { AccountDeletionGuard } from './account-deletion.guard.service';
import { AvatarPublicController } from './avatar-public.controller';
import { User } from './entities/user.entity';
import { UserController } from './user.controller';
import { UserService } from './user.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Wallet, WithdrawalRequest, Consultation]),
    MinioModule,
  ],
  controllers: [UserController, AvatarPublicController],
  providers: [UserService, AccountDeletionGuard],
  exports: [UserService, AccountDeletionGuard],
})
export class UserModule {}
