import { isStaffRole, Role } from '../../global/globalEnum';
import type { MessageKey } from '../../i18n/messages';

// Users, lawyers and admins each sign in on their own page (/login,
// /lawyer/login, /admin/login) and get their own interface; the page says
// which one it is and the account must match. The accountant works in the
// admin area too, so /admin/login is theirs as well. Checked after the password,
// so it only tells the account's owner which page to use. Optional, so API
// scripts and tests that don't care can leave it out — the role guards
// still decide what the token can do.
export function findPortalMismatch(
  role: Role,
  portal: Role | undefined,
): MessageKey | null {
  if (portal === undefined || portal === role) return null;
  if (portal === Role.ADMIN || portal === Role.ACCOUNTANT) {
    return isStaffRole(role) ? null : 'auth.notAdmin';
  }
  switch (role) {
    case Role.LAWYER:
      return 'auth.useLawyerPortal';
    case Role.ADMIN:
    case Role.ACCOUNTANT:
      return 'auth.useAdminPortal';
    case Role.USER:
      return 'auth.useUserPortal';
  }
}
