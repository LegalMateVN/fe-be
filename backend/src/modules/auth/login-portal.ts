import { isStaffRole, Role } from '../../global/globalEnum';

// Users, lawyers and admins each sign in on their own page (/login,
// /lawyer/login, /admin/login) and get their own interface; the page says
// which one it is and the account must match. The accountant works in the
// admin area too, so /admin/login is theirs as well. An account on the
// wrong page is refused exactly like a wrong password ("Tài khoản hoặc mật
// khẩu không chính xác"): the page never says whose account it is or where
// it belongs. Optional, so API scripts and tests that don't care can leave
// it out — the role guards still decide what the token can do.
export function isWrongPortal(role: Role, portal: Role | undefined): boolean {
  if (portal === undefined || portal === role) return false;
  if (portal === Role.ADMIN || portal === Role.ACCOUNTANT) {
    return !isStaffRole(role);
  }
  return true;
}
