import { Role } from '../../global/globalEnum';

// Each role signs in on its own page (phase2-data-model.md §2). The
// verification email sends its reader back to theirs, with ?verified=1 so
// the page can say the email is now confirmed. An account signed up in the
// mobile app (or asking for the mail again there) gets &app=1 as well: the
// confirmation page then offers to open the app instead of going on to the
// web (keycloak-auth.md, "Xác nhận email từ app").
export function signInPagePath(role: Role): string {
  switch (role) {
    case Role.LAWYER:
      return '/lawyer/login';
    case Role.ADMIN:
    case Role.ACCOUNTANT:
      return '/admin/login';
    case Role.USER:
      return '/login';
  }
}

export function verifiedRedirectUri(
  frontendUrl: string,
  role: Role,
  fromApp = false,
): string {
  const page = `${frontendUrl.replace(/\/+$/, '')}${signInPagePath(role)}`;
  return `${page}?verified=1${fromApp ? '&app=1' : ''}`;
}
