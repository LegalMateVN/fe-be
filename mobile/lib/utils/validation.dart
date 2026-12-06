// Form checks shown right under each field. They match
// frontend/lib/validation.ts, which in turn matches the backend DTOs
// (CreateUserDto): the backend still checks everything again.

final _lowercase = RegExp('[a-z]');
final _uppercase = RegExp('[A-Z]');
final _digit = RegExp(r'\d');
final _specialChar = RegExp('[^A-Za-z0-9]');
final _vnPhone = RegExp(r'^(\+84|0)(3|5|7|8|9)\d{8}$');
final _email = RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$');

const minAgeYears = 14;
const minNameLength = 4;
const minPasswordLength = 8;

enum EmailError { required, invalid }

enum PhoneError { required, invalid }

enum PasswordError { required, tooShort, weak }

enum DateOfBirthError { required, tooYoung }

EmailError? validateEmail(String email) {
  final trimmed = email.trim();
  if (trimmed.isEmpty) return EmailError.required;
  if (!_email.hasMatch(trimmed)) return EmailError.invalid;
  return null;
}

PhoneError? validatePhone(String phone) {
  final trimmed = phone.trim();
  if (trimmed.isEmpty) return PhoneError.required;
  if (!_vnPhone.hasMatch(trimmed)) return PhoneError.invalid;
  return null;
}

PasswordError? validatePassword(String password) {
  if (password.isEmpty) return PasswordError.required;
  if (password.length < minPasswordLength) return PasswordError.tooShort;
  final strong = passwordRuleResults(password).values.every((met) => met);
  return strong ? null : PasswordError.weak;
}

// The rules of a strong password, shown one by one under the field.
enum PasswordRule { length, lowercase, uppercase, digit, special }

Map<PasswordRule, bool> passwordRuleResults(String password) => {
  PasswordRule.length: password.length >= minPasswordLength,
  PasswordRule.lowercase: _lowercase.hasMatch(password),
  PasswordRule.uppercase: _uppercase.hasMatch(password),
  PasswordRule.digit: _digit.hasMatch(password),
  PasswordRule.special: _specialChar.hasMatch(password),
};

// Full years counted to the day, like IsMinAge on the backend: the birthday
// has to have come this year.
DateOfBirthError? validateDateOfBirth(DateTime? dateOfBirth, {DateTime? now}) {
  if (dateOfBirth == null) return DateOfBirthError.required;
  final today = now ?? DateTime.now();
  final birthdayPassed =
      today.month > dateOfBirth.month ||
      (today.month == dateOfBirth.month && today.day >= dateOfBirth.day);
  final age = today.year - dateOfBirth.year - (birthdayPassed ? 0 : 1);
  return age >= minAgeYears ? null : DateOfBirthError.tooYoung;
}
