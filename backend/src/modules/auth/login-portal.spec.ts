import { Role } from '../../global/globalEnum';
import { findPortalMismatch } from './login-portal';

describe('findPortalMismatch', () => {
  it.each([Role.USER, Role.LAWYER, Role.ADMIN, Role.ACCOUNTANT])(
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
    [Role.ACCOUNTANT, Role.USER, 'auth.useAdminPortal'],
    [Role.ACCOUNTANT, Role.LAWYER, 'auth.useAdminPortal'],
  ])('sends a %s away from the %s portal', (role, portal, message) => {
    expect(findPortalMismatch(role, portal)).toBe(message);
  });

  it('lets the accountant and the admin share the admin portal', () => {
    expect(findPortalMismatch(Role.ACCOUNTANT, Role.ADMIN)).toBeNull();
    expect(findPortalMismatch(Role.ADMIN, Role.ACCOUNTANT)).toBeNull();
    expect(findPortalMismatch(Role.USER, Role.ACCOUNTANT)).toBe(
      'auth.notAdmin',
    );
  });
});
