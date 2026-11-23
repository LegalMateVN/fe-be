import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';

// @nestjs/throttler's default ThrottlerException carries the raw library
// message "ThrottlerException: Too Many Requests", which the global
// AllExceptionsFilter would otherwise forward verbatim to the client. Wrap it
// in the app's ResponseData envelope with a clean message instead.
// A rate limit that an env var can raise. The e2e suite makes far more
// requests a minute than a person does, so it sets these higher for a run
// (THROTTLE_LIMIT, AUTH_THROTTLE_LIMIT — see .env.example); unset means the
// production value.
export function throttleLimit(name: string, fallback: number): number {
  const configured = Number(process.env[name]);
  return Number.isInteger(configured) && configured > 0 ? configured : fallback;
}

@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected throwThrottlingException(): Promise<void> {
    return Promise.reject(
      new HttpException(
        new ResponseData<null>(
          null,
          HttpStatus.TOO_MANY_REQUESTS,
          HttpMessage.TOO_MANY_REQUESTS,
        ),
        HttpStatus.TOO_MANY_REQUESTS,
      ),
    );
  }
}
