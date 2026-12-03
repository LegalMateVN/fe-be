import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PushPlatform, PushToken } from './entities/push-token.entity';

// The phones that want push, per account.
@Injectable()
export class PushTokenService {
  constructor(
    @InjectRepository(PushToken)
    private readonly tokens: Repository<PushToken>,
  ) {}

  // Registering again is how a token stays fresh. A token already held by
  // another account moves here: the phone changed hands (sign-out, then
  // sign-in as someone else), and the old account must stop getting its
  // news on it.
  async register(
    userId: number,
    token: string,
    platform: PushPlatform,
    language = 'vi',
    sessionId: string | null = null,
  ): Promise<void> {
    await this.tokens.upsert(
      {
        userId,
        token,
        platform,
        language,
        sessionId,
        lastSeenAt: new Date(),
      },
      { conflictPaths: ['token'] },
    );
  }

  // Only the account's own token: one user cannot unregister another's
  // phone by guessing.
  async remove(userId: number, token: string): Promise<void> {
    await this.tokens.delete({ userId, token });
  }
}
