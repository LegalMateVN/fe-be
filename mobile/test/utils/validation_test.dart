import 'package:flutter_test/flutter_test.dart';
import 'package:legalmate/utils/validation.dart';

// Same cases as the web form (frontend/lib/validation.ts) and the backend
// DTO (CreateUserDto).
void main() {
  test('email', () {
    expect(validateEmail(' '), EmailError.required);
    expect(validateEmail('a@b'), EmailError.invalid);
    expect(validateEmail(' client01@demo.legalmate.vn '), isNull);
  });

  test('Vietnamese phone number', () {
    expect(validatePhone(''), PhoneError.required);
    expect(validatePhone('0212345678'), PhoneError.invalid);
    expect(validatePhone('091234567'), PhoneError.invalid);
    expect(validatePhone('0912345678'), isNull);
    expect(validatePhone('+84912345678'), isNull);
  });

  test('password strength', () {
    expect(validatePassword(''), PasswordError.required);
    expect(validatePassword('Ab1@'), PasswordError.tooShort);
    expect(validatePassword('abcdefgh1@'), PasswordError.weak);
    expect(validatePassword('Abcdefgh1'), PasswordError.weak);
    expect(validatePassword('Demo@123'), isNull);
  });

  test('date of birth counts full years to the day', () {
    final now = DateTime(2026, 12, 6);
    expect(validateDateOfBirth(null, now: now), DateOfBirthError.required);
    // Turns 14 tomorrow.
    expect(
      validateDateOfBirth(DateTime(2012, 12, 7), now: now),
      DateOfBirthError.tooYoung,
    );
    // Turns 14 today.
    expect(validateDateOfBirth(DateTime(2012, 12, 6), now: now), isNull);
    expect(validateDateOfBirth(DateTime(2012, 1, 1), now: now), isNull);
    expect(
      validateDateOfBirth(DateTime(2013, 1, 1), now: now),
      DateOfBirthError.tooYoung,
    );
  });
}
