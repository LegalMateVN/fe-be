import { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import {
  clearRefreshCookie,
  isWebAppRequest,
  readRefreshCookie,
  REFRESH_COOKIE,
  setRefreshCookie,
} from './auth-cookie';

function config(values: Record<string, string> = {}): ConfigService {
  const all: Record<string, string> = {
    CORS_ORIGINS: 'http://localhost:3001, https://legalmate.vn',
    ...values,
  };
  return { get: (key: string) => all[key] } as unknown as ConfigService;
}

function request(headers: Record<string, string>): Request {
  return { headers } as unknown as Request;
}

describe('auth cookie', () => {
  it.each([
    ['http://localhost:3001', true],
    ['https://legalmate.vn', true],
    ['https://evil.example', false],
  ])('treats Origin %s as the web app: %s', (origin, expected) => {
    expect(isWebAppRequest(request({ origin }), config())).toBe(expected);
  });

  it('treats a request without Origin (the mobile app) as not the web app', () => {
    expect(isWebAppRequest(request({}), config())).toBe(false);
  });

  it('reads the refresh token among other cookies', () => {
    expect(
      readRefreshCookie(
        request({ cookie: `theme=dark; ${REFRESH_COOKIE}=abc.def%3D; x=1` }),
      ),
    ).toBe('abc.def=');
    expect(readRefreshCookie(request({ cookie: 'theme=dark' }))).toBe(
      undefined,
    );
    expect(readRefreshCookie(request({}))).toBe(undefined);
  });

  it('sets an HttpOnly, Secure, SameSite=Strict cookie scoped to /auth', () => {
    const cookie = jest.fn();
    setRefreshCookie(
      { cookie } as unknown as Response,
      config(),
      'token',
      2592000,
    );

    expect(cookie).toHaveBeenCalledWith(REFRESH_COOKIE, 'token', {
      httpOnly: true,
      secure: true,
      sameSite: 'strict',
      path: '/auth',
      maxAge: 2592000 * 1000,
    });
  });

  it('drops Secure only when told to, and clears with the same scope', () => {
    const clearCookie = jest.fn();
    clearRefreshCookie(
      { clearCookie } as unknown as Response,
      config({ AUTH_COOKIE_SECURE: 'false' }),
    );

    expect(clearCookie).toHaveBeenCalledWith(REFRESH_COOKIE, {
      httpOnly: true,
      secure: false,
      sameSite: 'strict',
      path: '/auth',
    });
  });
});
