import {
  ExecutionContext,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { Role } from 'src/global/globalEnum';
import { Repository } from 'typeorm';
import { User } from '../user/entities/user.entity';
import {
  AssistantDataTokenService,
  isDataRole,
} from './assistant-data-token.service';
import { AssistantDataGuard } from './assistant-data.guard';

const SECRET = 'test-secret';

describe('AssistantDataGuard', () => {
  const jwt = new JwtService({ secret: SECRET });
  const tokens = new AssistantDataTokenService(jwt);
  let users: Record<number, Partial<User>>;

  beforeEach(() => {
    users = {
      7: { id: 7, email: 'ls@x.vn', role: Role.LAWYER, isActive: true },
      8: { id: 8, email: 'c@x.vn', role: Role.USER, isActive: true },
      9: { id: 9, email: 'admin@x.vn', role: Role.ADMIN, isActive: true },
    };
  });

  function guard(required: Role | undefined) {
    const reflector = {
      getAllAndOverride: () => required,
    } as unknown as Reflector;
    const repository = {
      findOne: ({ where }: { where: { id: number } }) =>
        Promise.resolve(
          users[where.id] ? { deletedAt: null, ...users[where.id] } : null,
        ),
    } as unknown as Repository<User>;
    return new AssistantDataGuard(reflector, tokens, repository);
  }

  function context(authorization?: string) {
    const request: { headers: Record<string, string>; user?: unknown } = {
      headers: authorization ? { authorization } : {},
    };
    const ctx = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { ctx, request };
  }

  it('lets a lawyer token in and sets the lawyer as the request user', async () => {
    const { ctx, request } = context(`Bearer ${tokens.sign(7, Role.LAWYER)}`);
    await expect(guard(Role.LAWYER).canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 7,
      email: 'ls@x.vn',
      role: Role.LAWYER,
    });
  });

  it('refuses a missing, foreign or expired token', async () => {
    const otherSecret = new AssistantDataTokenService(
      new JwtService({ secret: 'other' }),
    ).sign(7, Role.LAWYER);
    // A file-link token: same secret, no data audience.
    const fileToken = jwt.sign({ objectKey: 'a/b.pdf' }, { expiresIn: 60 });
    const expired = jwt.sign(
      { role: Role.LAWYER },
      { subject: '7', audience: 'assistant-data', expiresIn: -10 },
    );
    for (const header of [
      undefined,
      'Basic abc',
      `Bearer ${otherSecret}`,
      `Bearer ${fileToken}`,
      `Bearer ${expired}`,
    ]) {
      await expect(
        guard(Role.LAWYER).canActivate(context(header).ctx),
      ).rejects.toBeInstanceOf(UnauthorizedException);
    }
  });

  it('refuses a token for another role than the route', async () => {
    const { ctx } = context(`Bearer ${tokens.sign(7, Role.LAWYER)}`);
    await expect(guard(Role.ADMIN).canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    const admin = context(`Bearer ${tokens.sign(9, Role.ADMIN)}`);
    await expect(
      guard(Role.LAWYER).canActivate(admin.ctx),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('lets an admin token into the admin routes', async () => {
    const { ctx, request } = context(`Bearer ${tokens.sign(9, Role.ADMIN)}`);
    await expect(guard(Role.ADMIN).canActivate(ctx)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 9,
      email: 'admin@x.vn',
      role: Role.ADMIN,
    });
  });

  it('never signs a token for a client', () => {
    expect(isDataRole(Role.USER)).toBe(false);
    expect(isDataRole(Role.ADMIN)).toBe(true);
  });

  it('reads the account again: locked, deleted or no longer a lawyer', async () => {
    const header = `Bearer ${tokens.sign(7, Role.LAWYER)}`;

    users[7].isActive = false;
    await expect(
      guard(Role.LAWYER).canActivate(context(header).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    users[7] = { ...users[7], isActive: true, deletedAt: new Date() };
    await expect(
      guard(Role.LAWYER).canActivate(context(header).ctx),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    users[7] = { ...users[7], deletedAt: null, role: Role.USER };
    await expect(
      guard(Role.LAWYER).canActivate(context(header).ctx),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
