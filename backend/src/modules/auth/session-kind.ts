import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import { SessionKind } from '../user-session/entities/user-session.entity';
import { isWebAppRequest } from './auth-cookie';

// The header the mobile app sends with every request.
export const CLIENT_HEADER = 'x-client';

export function isAppRequest(request: Request): boolean {
  return request.headers[CLIENT_HEADER] === 'app';
}

// Which kind of device a sign-in comes from (keycloak-auth.md, "Một phiên
// cho mỗi loại thiết bị"): the web app by its Origin, the mobile app by
// X-Client: app. Anything else — scripts, Swagger, the e2e suite's API
// calls — is null and may keep as many sessions as it likes.
export function sessionKindOf(
  request: Request,
  config: ConfigService,
): SessionKind | null {
  if (isWebAppRequest(request, config)) return SessionKind.WEB;
  return isAppRequest(request) ? SessionKind.APP : null;
}
