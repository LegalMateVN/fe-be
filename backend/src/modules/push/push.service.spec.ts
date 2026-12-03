import { Repository } from 'typeorm';
import { PushPlatform, PushToken } from './entities/push-token.entity';
import { PushTokenService } from './push.service';

describe('PushTokenService', () => {
  it('registers by token, so a phone that changed hands moves account', async () => {
    const repo = { upsert: jest.fn(), delete: jest.fn() };
    const service = new PushTokenService(
      repo as unknown as Repository<PushToken>,
    );
    await service.register(7, 'token-1', PushPlatform.ANDROID, 'en', 's-1');
    expect(repo.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 7,
        token: 'token-1',
        platform: 'android',
        language: 'en',
        // The session it goes away with (UserSessionService.start).
        sessionId: 's-1',
      }),
      { conflictPaths: ['token'] },
    );
  });

  it('removes only the account’s own token', async () => {
    const repo = { upsert: jest.fn(), delete: jest.fn() };
    const service = new PushTokenService(
      repo as unknown as Repository<PushToken>,
    );
    await service.remove(7, 'token-1');
    expect(repo.delete).toHaveBeenCalledWith({ userId: 7, token: 'token-1' });
  });
});
