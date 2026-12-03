import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { KeycloakModule } from '../keycloak/keycloak.module';
import { PushToken } from '../push/entities/push-token.entity';
import { UserSession } from './entities/user-session.entity';
import { UserSessionService } from './user-session.service';

// One session per kind of device (keycloak-auth.md, "Một phiên cho mỗi loại
// thiết bị"). A module of its own so that both sign-in (AuthModule) and the
// password change (UserModule) can end sessions without importing each
// other.
@Module({
  imports: [TypeOrmModule.forFeature([UserSession, PushToken]), KeycloakModule],
  providers: [UserSessionService],
  exports: [UserSessionService],
})
export class UserSessionModule {}
