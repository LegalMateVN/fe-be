import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { ResponseData } from 'src/global/globalClass';
import { HttpMessage } from 'src/global/globalEnum';

// @nestjs/throttler's default ThrottlerException carries the raw library
// message "ThrottlerException: Too Many Requests", which the global
// AllExceptionsFilter would otherwise forward verbatim to the client. Wrap it
// in the app's ResponseData envelope with a clean message instead.
@Injectable()
export class AppThrottlerGuard extends ThrottlerGuard {
  protected async throwThrottlingException(): Promise<void> {
    throw new HttpException(
      new ResponseData<null>(
        null,
        HttpStatus.TOO_MANY_REQUESTS,
        HttpMessage.TOO_MANY_REQUESTS,
      ),
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
