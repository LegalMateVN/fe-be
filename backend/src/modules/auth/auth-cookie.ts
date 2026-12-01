import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import { corsOrigins } from 'src/common/cors-origins';

// Browsers keep the refresh token in this cookie (keycloak-auth.md, "Phiên
// đăng nhập"): HttpOnly so no script — XSS included — can read it, and
// scoped to /auth so it only travels with sign-in, refresh and sign-out.
export const REFRESH_COOKIE = 'legalmate_refresh';
const REFRESH_COOKIE_PATH = '/auth';

// A request from one of the web app's origins (CORS_ORIGINS) is a browser:
// its refresh token goes into the cookie and never into the body. Anything
// else — the mobile app, scripts, Swagger — sends no such Origin and gets it
// in the body instead. This is also the CSRF check of the cookie: a page on
// another origin can't be on the list, and SameSite=Strict keeps the
// browser from attaching the cookie to its requests in the first place.
export function isWebAppRequest(
  request: Request,
  config: ConfigService,
): boolean {
  const origin = request.headers.origin;
  return (
    typeof origin === 'string' &&
    corsOrigins(config.get<string>('CORS_ORIGINS')).includes(origin)
  );
}

export function readRefreshCookie(request: Request): string | undefined {
  for (const part of (request.headers.cookie ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) continue;
    if (part.slice(0, separator).trim() !== REFRESH_COOKIE) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim()) || undefined;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

// Lives exactly as long as the Keycloak session would let the token work
// (refresh_expires_in), and is set again on every refresh, so it slides
// with the session's idle timeout.
export function setRefreshCookie(
  response: Response,
  config: ConfigService,
  refreshToken: string,
  expiresInSeconds: number,
): void {
  response.cookie(REFRESH_COOKIE, refreshToken, {
    ...cookieOptions(config),
    maxAge: expiresInSeconds * 1000,
  });
}

export function clearRefreshCookie(
  response: Response,
  config: ConfigService,
): void {
  response.clearCookie(REFRESH_COOKIE, cookieOptions(config));
}

function cookieOptions(config: ConfigService): CookieOptions {
  return {
    httpOnly: true,
    // Browsers accept Secure cookies from http://localhost; only a dev
    // backend reached over plain HTTP on another host (a LAN IP) needs
    // AUTH_COOKIE_SECURE=false.
    secure: config.get<string>('AUTH_COOKIE_SECURE') !== 'false',
    sameSite: 'strict',
    path: REFRESH_COOKIE_PATH,
  };
}
