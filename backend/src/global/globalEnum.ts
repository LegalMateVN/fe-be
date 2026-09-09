// Các giá trị dưới đây là KEY tra vào dictionary ở src/i18n/messages.ts, không
// phải text cuối cùng — LocalizationInterceptor (response thành công) và
// AllExceptionsFilter (response lỗi) dịch key này sang đúng locale của
// request trước khi trả về client.
export enum HttpMessage {
  OK = 'common.ok',
  CREATED = 'common.created',
  BAD_REQUEST = 'common.badRequest',
  UNAUTHORIZED = 'common.unauthorized',
  FORBIDDEN = 'common.forbidden',
  NOT_FOUND = 'common.notFound',
  CONFLICT = 'common.conflict',
  TOO_MANY_REQUESTS = 'common.tooManyRequests',
  INTERNAL_SERVER_ERROR = 'common.internalServerError',
}

export enum Role {
  USER = 'user',
  ADMIN = 'admin',
}
