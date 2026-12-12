import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

// Where the current HTTP request came from, readable anywhere down its
// async chain (as the locale is, i18n/locale-context.ts). The audit log
// stamps it on every row without each service passing the request along.
// Outside a request (cron, PayOS reconcile, scripts) there is none.
export interface RequestOrigin {
  ip: string | null;
  userAgent: string | null;
}

const originStorage = new AsyncLocalStorage<RequestOrigin>();

export function runWithRequestOrigin<T>(
  origin: RequestOrigin,
  callback: () => T,
): T {
  return originStorage.run(origin, callback);
}

export function getRequestOrigin(): RequestOrigin | null {
  return originStorage.getStore() ?? null;
}

// req.ip honours TRUST_PROXY (common/trust-proxy.ts), so behind Caddy it is
// the client's address, not the proxy's.
export function requestOrigin(req: Request): RequestOrigin {
  const userAgent = req.headers['user-agent'];
  return {
    ip: req.ip ?? null,
    userAgent: typeof userAgent === 'string' ? userAgent : null,
  };
}

@Injectable()
export class RequestOriginMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    runWithRequestOrigin(requestOrigin(req), next);
  }
}
