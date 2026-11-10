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

  test('date of birth counts the birth year only', () {
    final now = DateTime(2026, 1, 1);
    expect(validateDateOfBirth(null, now: now), DateOfBirthError.required);
    expect(
      validateDateOfBirth(DateTime(2013, 12, 31), now: now),
      DateOfBirthError.tooYoung,
    );
    expect(validateDateOfBirth(DateTime(2012, 12, 31), now: now), isNull);
  });
}
