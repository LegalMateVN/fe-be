import { Role } from '../../global/globalEnum';
import { isWrongPortal } from './login-portal';

describe('isWrongPortal', () => {
  it.each([Role.USER, Role.LAWYER, Role.ADMIN, Role.ACCOUNTANT])(
    'lets a %s in without a portal or on their own one',
    (role) => {
      expect(isWrongPortal(role, undefined)).toBe(false);
      expect(isWrongPortal(role, role)).toBe(false);
    },
  );

  it.each([
    [Role.LAWYER, Role.USER],
    [Role.ADMIN, Role.USER],
    [Role.USER, Role.LAWYER],
    [Role.ADMIN, Role.LAWYER],
    [Role.USER, Role.ADMIN],
    [Role.LAWYER, Role.ADMIN],
    [Role.ACCOUNTANT, Role.USER],
    [Role.ACCOUNTANT, Role.LAWYER],
  ])('turns a %s away from the %s portal', (role, portal) => {
    expect(isWrongPortal(role, portal)).toBe(true);
  });

  it('lets the accountant and the admin share the admin portal', () => {
    expect(isWrongPortal(Role.ACCOUNTANT, Role.ADMIN)).toBe(false);
    expect(isWrongPortal(Role.ADMIN, Role.ACCOUNTANT)).toBe(false);
    expect(isWrongPortal(Role.USER, Role.ACCOUNTANT)).toBe(true);
  });
});
