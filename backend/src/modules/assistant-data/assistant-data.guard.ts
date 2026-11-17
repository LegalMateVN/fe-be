import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { InjectRepository } from '@nestjs/typeorm';
import { Request } from 'express';
import { t } from 'src/i18n/messages';
import { AuthenticatedUser } from 'src/passports/jwt.strategy';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity';
import { DATA_ROLE_KEY } from './assistant-data-role.decorator';
import {
  AssistantDataTokenService,
  DataRole,
  DataTokenClaims,
} from './assistant-data-token.service';

// Lets the AI service read /assistant-data/* with a data token and nothing
// else (staff-ai-assistant.md §4). A Keycloak login token is refused here,
// and a data token is refused by JwtAuthGuard everywhere else. Like
// JwtStrategy, the account is read again on every call: locking, deleting
// or changing the role of an account takes effect before the token expires.
@Injectable()
export class AssistantDataGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: AssistantDataTokenService,
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const required = this.reflector.getAllAndOverride<DataRole | undefined>(
      DATA_ROLE_KEY,
      [context.getHandler(), context.getClass()],
    );
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: AuthenticatedUser }>();

    const claims = this.readClaims(request);
    if (!required || claims.role !== required) {
      throw new ForbiddenException(t('assistantData.wrongRole'));
    }

    const user = await this.userRepository.findOne({
      where: { id: claims.sub },
      withDeleted: true,
    });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException(t('auth.accountDeleted'));
    }
    if (!user.isActive) {
      throw new UnauthorizedException(t('auth.accountLocked'));
    }
    if (user.role !== claims.role) {
      throw new ForbiddenException(t('assistantData.wrongRole'));
    }

    request.user = { id: user.id, email: user.email, role: user.role };
    return true;
  }

  private readClaims(request: Request): DataTokenClaims {
    const header = request.headers.authorization ?? '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException(t('assistantData.invalidToken'));
    }
    try {
      return this.tokens.verify(token);
    } catch {
      throw new UnauthorizedException(t('assistantData.invalidToken'));
    }
  }
}
