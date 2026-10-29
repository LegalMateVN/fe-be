import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { t } from 'src/i18n/messages';

interface MaybeResponseData {
  message?: unknown;
}

function hasTranslatableMessage(
  body: unknown,
): body is MaybeResponseData & { message: string } {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as MaybeResponseData).message === 'string'
  );
}

// The success-path counterpart to AllExceptionsFilter on the error path: a
// controller normally returns a ResponseData whose `message` is an i18n
// key (e.g. HttpMessage.OK, or a custom key like
// 'user.changePasswordSuccess') — translated into the request's locale
// right before the successful response is serialized.
@Injectable()
export class LocalizationInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next
      .handle()
      .pipe(
        map((body: unknown) =>
          hasTranslatableMessage(body)
            ? { ...body, message: t(body.message) }
            : body,
        ),
      );
  }
}
