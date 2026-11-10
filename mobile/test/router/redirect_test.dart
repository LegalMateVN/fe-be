import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/models/auth_user.dart';
import 'package:legalmate/router/app_router.dart';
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
    expect(redirectFor(signedOut, Routes.lawyerConsultations), Routes.login);
  });

  test('a client stays in the client area', () {
    expect(redirectFor(client, Routes.splash), Routes.home);
    expect(redirectFor(client, Routes.login), Routes.home);
    expect(redirectFor(client, Routes.register), Routes.home);
    expect(redirectFor(client, Routes.lawyerEarnings), Routes.home);
    expect(redirectFor(client, Routes.consultations), isNull);
  });

  test('a lawyer stays in the lawyer area', () {
    expect(redirectFor(lawyer, Routes.splash), Routes.lawyerConsultations);
    expect(redirectFor(lawyer, Routes.login), Routes.lawyerConsultations);
    expect(redirectFor(lawyer, Routes.home), Routes.lawyerConsultations);
    expect(redirectFor(lawyer, Routes.lawyers), Routes.lawyerConsultations);
    expect(redirectFor(lawyer, Routes.lawyerArea), Routes.lawyerConsultations);
    expect(redirectFor(lawyer, Routes.lawyerAccount), isNull);
  });

  test('"/lawyers" (client search) is not mistaken for the lawyer area', () {
    expect(redirectFor(signedOut, Routes.lawyers), isNull);
    expect(redirectFor(client, Routes.lawyers), isNull);
  });
}
