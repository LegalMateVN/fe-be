import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserModule } from '../user/user.module';
import { LawyerModule } from '../lawyer/lawyer.module';
import { KeycloakModule } from '../keycloak/keycloak.module';
import { MailModule } from '../mail/mail.module';
import { UserSessionModule } from '../user-session/user-session.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from '../../passports/jwt.strategy';
import { PasswordResetToken } from './entities/password-reset-token.entity';

@Module({
  imports: [
    UserModule,
    LawyerModule,
    KeycloakModule,
    MailModule,
    UserSessionModule,
    PassportModule,
    TypeOrmModule.forFeature([PasswordResetToken]),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
})
export class AuthModule {}
