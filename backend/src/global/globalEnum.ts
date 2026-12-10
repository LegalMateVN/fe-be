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
  // Signs in on /admin/login and sees only the money screens; the only one
  // who moves money by hand (payouts, wallet adjustments). Made once with
  // `npm run accountant:create`, never through the API.
  ACCOUNTANT = 'accountant',
}

// The platform's own people, who work in /admin: kept out of the user
// counts and the user management list, hold no wallet, can't be deleted
// from there and can't use the mobile app.
export const STAFF_ROLES: readonly Role[] = [Role.ADMIN, Role.ACCOUNTANT];

export function isStaffRole(role: Role): boolean {
  return STAFF_ROLES.includes(role);
}
