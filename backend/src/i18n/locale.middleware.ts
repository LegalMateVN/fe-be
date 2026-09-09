import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';
import { parseLocale, runWithLocale } from './locale-context';

@Injectable()
export class LocaleMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction): void {
    const locale = parseLocale(req.headers['accept-language']);
    runWithLocale(locale, next);
  }
}
