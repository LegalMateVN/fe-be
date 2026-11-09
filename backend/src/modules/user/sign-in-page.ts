import { Role } from '../../global/globalEnum';

// Each role signs in on its own page (phase2-data-model.md §2). The
// verification email sends its reader back to theirs, with ?verified=1 so
// the page can say the email is now confirmed.
export function signInPagePath(role: Role): string {
  switch (role) {
    case Role.LAWYER:
      return '/lawyer/login';
    case Role.ADMIN:
      return '/admin/login';
    case Role.USER:
      return '/login';
  }
}

export function verifiedRedirectUri(frontendUrl: string, role: Role): string {
  return `${frontendUrl.replace(/\/+$/, '')}${signInPagePath(role)}?verified=1`;
}
