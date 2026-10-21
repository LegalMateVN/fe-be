import { Role } from '../../global/globalEnum';
import { findPortalMismatch } from './login-portal';

describe('findPortalMismatch', () => {
  it.each([Role.USER, Role.LAWYER, Role.ADMIN])(
    'lets a %s in without a portal or on their own one',
    (role) => {
      expect(findPortalMismatch(role, undefined)).toBeNull();
      expect(findPortalMismatch(role, role)).toBeNull();
    },
  );

  it.each([
    [Role.LAWYER, Role.USER, 'auth.useLawyerPortal'],
    [Role.ADMIN, Role.USER, 'auth.useAdminPortal'],
    [Role.USER, Role.LAWYER, 'auth.useUserPortal'],
    [Role.ADMIN, Role.LAWYER, 'auth.useAdminPortal'],
    [Role.USER, Role.ADMIN, 'auth.notAdmin'],
    [Role.LAWYER, Role.ADMIN, 'auth.notAdmin'],
  ])('sends a %s away from the %s portal', (role, portal, message) => {
    expect(findPortalMismatch(role, portal)).toBe(message);
  });
});
