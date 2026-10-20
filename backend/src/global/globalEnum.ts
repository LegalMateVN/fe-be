// The values below are KEYS looked up in the dictionary at
// src/i18n/messages.ts, not the final text — LocalizationInterceptor (a
// successful response) and AllExceptionsFilter (an error response)
// translate this key into the request's locale before returning it to the
// client.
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
  // A Users row + a LawyerProfiles row (see LawyerModule). Can log in while
  // the profile is still draft/pending, but only appears to users once an
  // admin approves it.
  LAWYER = 'lawyer',
}
