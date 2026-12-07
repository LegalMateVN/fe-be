import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { SessionKind } from '../user-session/entities/user-session.entity';
import { isAppRequest, sessionKindOf } from './session-kind';

const config = {
  get: () => 'http://localhost:3001',
} as unknown as ConfigService;

function request(headers: Record<string, string>): Request {
  return { headers } as unknown as Request;
}

describe('sessionKindOf', () => {
  it('knows the web app by its Origin', () => {
    expect(
      sessionKindOf(request({ origin: 'http://localhost:3001' }), config),
    ).toBe(SessionKind.WEB);
  });

  it('knows the mobile app by its header', () => {
    expect(sessionKindOf(request({ 'x-client': 'app' }), config)).toBe(
      SessionKind.APP,
    );
  });

  it('leaves scripts, Swagger and other origins unlimited', () => {
    expect(sessionKindOf(request({}), config)).toBeNull();
    expect(
      sessionKindOf(request({ origin: 'https://evil.example' }), config),
    ).toBeNull();
  });
});

describe('isAppRequest', () => {
  it('is true only for the header the mobile app sends', () => {
    expect(isAppRequest(request({ 'x-client': 'app' }))).toBe(true);
    expect(isAppRequest(request({ 'x-client': 'web' }))).toBe(false);
    expect(isAppRequest(request({ origin: 'http://localhost:3001' }))).toBe(
      false,
    );
  });
});
