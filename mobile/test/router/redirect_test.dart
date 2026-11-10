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
}
