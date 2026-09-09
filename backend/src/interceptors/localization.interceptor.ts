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

// Đối xứng với AllExceptionsFilter ở nhánh lỗi: controller thường trả
// ResponseData với `message` là 1 key i18n (vd HttpMessage.OK, hoặc key tự
// đặt như 'user.changePasswordSuccess') — dịch sang đúng locale của request
// ngay trước khi serialize response thành công.
@Injectable()
export class LocalizationInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    return next.handle().pipe(
      map((body: unknown) =>
        hasTranslatableMessage(body) ? { ...body, message: t(body.message) } : body,
      ),
    );
  }
}
