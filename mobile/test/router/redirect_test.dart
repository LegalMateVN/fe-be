import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/router/redirect.dart';
import 'package:legalmate/router/routes.dart';
import 'package:legalmate/state/auth_state.dart';

import '../support/fakes.dart';

void main() {
  final client = SignedIn(AuthUser.fromJson(userJson()));
  final lawyer = SignedIn(AuthUser.fromJson(userJson(role: 'lawyer')));
  const signedOut = SignedOut();

  test('waits on the splash screen while the session is restored', () {
    expect(redirectFor(const AuthRestoring(), Routes.home), Routes.splash);
    expect(redirectFor(const AuthRestoring(), Routes.splash), isNull);
  });

  test('signed out: the client area is public, the lawyer area is not', () {
    expect(redirectFor(signedOut, Routes.splash), Routes.home);
    expect(redirectFor(signedOut, Routes.home), isNull);
    expect(redirectFor(signedOut, Routes.account), isNull);
    expect(redirectFor(signedOut, Routes.login), isNull);
    expect(redirectFor(signedOut, Routes.lawyerHome), Routes.login);
  });

  test('a client stays in the client area', () {
    expect(redirectFor(client, Routes.splash), Routes.home);
    expect(redirectFor(client, Routes.login), Routes.home);
    expect(redirectFor(client, Routes.register), Routes.home);
    expect(redirectFor(client, Routes.lawyerEarnings), Routes.home);
    expect(redirectFor(client, Routes.consultations), isNull);
  });

  test('a lawyer stays in the lawyer area', () {
    expect(redirectFor(lawyer, Routes.splash), Routes.lawyerHome);
    expect(redirectFor(lawyer, Routes.login), Routes.lawyerHome);
    expect(redirectFor(lawyer, Routes.home), Routes.lawyerHome);
    expect(redirectFor(lawyer, Routes.lawyers), Routes.lawyerHome);
    expect(redirectFor(lawyer, Routes.lawyerArea), Routes.lawyerHome);
    expect(redirectFor(lawyer, Routes.lawyerAccount), isNull);
    expect(redirectFor(lawyer, Routes.lawyerConsultations), isNull);
  });

  test('"/lawyers" (client search) is not mistaken for the lawyer area', () {
    expect(redirectFor(signedOut, Routes.lawyers), isNull);
    expect(redirectFor(client, Routes.lawyers), isNull);
  });

  test('the pages of steps 4-10 follow the same areas', () {
    // Booking and consultations are client pages.
    expect(redirectFor(client, Routes.booking('a-b')), isNull);
    expect(redirectFor(client, Routes.consultation('c1')), isNull);
    expect(redirectFor(lawyer, Routes.consultation('c1')), Routes.lawyerHome);
    // The lawyer's own pages.
    expect(redirectFor(lawyer, Routes.lawyerServices), isNull);
    expect(redirectFor(lawyer, Routes.lawyerConsultation('c1')), isNull);
    expect(redirectFor(client, Routes.lawyerSchedule), Routes.home);
    // Wallet, messages and calls are for both roles, signed in only.
    for (final path in [
      Routes.wallet,
      Routes.withdraw,
      Routes.conversation('c1'),
      Routes.call('c1'),
    ]) {
      expect(redirectFor(client, path), isNull);
      expect(redirectFor(lawyer, path), isNull);
      expect(redirectFor(signedOut, path), Routes.login);
    }
  });

  test('the reset link opens whoever is signed in', () {
    expect(redirectFor(signedOut, Routes.resetPassword), isNull);
    expect(redirectFor(client, Routes.resetPassword), isNull);
    expect(redirectFor(lawyer, Routes.resetPassword), isNull);
    expect(
      redirectFor(const AuthRestoring(), Routes.resetPassword),
      Routes.splash,
    );
  });

  test('opens the sign-in screen only when the app signed itself out', () {
    const kicked = SignedOut(
      notice: 'Tài khoản vừa đăng nhập trên thiết bị khác',
    );
    expect(signedOutWithNotice(client, kicked), isTrue);
    expect(signedOutWithNotice(lawyer, kicked), isTrue);
    // Opened on a saved session that ended while the app was closed.
    expect(signedOutWithNotice(const AuthRestoring(), kicked), isTrue);
    // The user signed out, or the app had no session to open on.
    expect(signedOutWithNotice(client, signedOut), isFalse);
    expect(signedOutWithNotice(const AuthRestoring(), signedOut), isFalse);
    expect(signedOutWithNotice(null, kicked), isFalse);
  });
}
