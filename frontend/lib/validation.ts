// Client-side validation to show clear errors right in the form, instead
// of relying only on the browser's default validation (easy to miss/
// unclear). These rules must match the corresponding DTOs on the backend
// (see src/common/validators and src/modules/*/dto in the backend repo).

const LOWERCASE_RE = /[a-z]/;
const UPPERCASE_RE = /[A-Z]/;
const DIGIT_RE = /\d/;
const SPECIAL_CHAR_RE = /[^A-Za-z0-9]/;
const VN_PHONE_RE = /^(\+84|0)(3|5|7|8|9)\d{8}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const MIN_AGE_YEARS = 14;

export function getRequiredError(
  value: string,
  message: string,
): string | null {
  return value.trim() ? null : message;
}

export function getEmailError(
  email: string,
  messages: { required: string; invalid: string },
): string | null {
  const trimmed = email.trim();
  if (!trimmed) return messages.required;
  if (!EMAIL_RE.test(trimmed)) return messages.invalid;
  return null;
}

export function getPhoneError(
  phone: string,
  messages: { required: string; invalid: string },
): string | null {
  const trimmed = phone.trim();
  if (!trimmed) return messages.required;
  if (!VN_PHONE_RE.test(trimmed)) return messages.invalid;
  return null;
}

export function getPasswordError(
  password: string,
  messages: { required: string; tooShort: string; weak: string },
): string | null {
  if (!password) return messages.required;
  if (password.length < 8) return messages.tooShort;

  const isStrong =
    LOWERCASE_RE.test(password) &&
    UPPERCASE_RE.test(password) &&
    DIGIT_RE.test(password) &&
    SPECIAL_CHAR_RE.test(password);

  return isStrong ? null : messages.weak;
}

export function getDateOfBirthError(
  dateOfBirth: string,
  messages: { required: string; invalid: string; tooYoung: string },
  minAgeYears: number = MIN_AGE_YEARS,
): string | null {
  if (!dateOfBirth) return messages.required;

  const birthDate = new Date(dateOfBirth);
  if (Number.isNaN(birthDate.getTime())) return messages.invalid;

  // Full years counted to the day, like IsMinAge on the backend: the birthday
  // has to have come this year. The input's "YYYY-MM-DD" parses as UTC
  // midnight, so its parts are read in UTC; today is the user's own date.
  const today = new Date();
  const birthdayPassed =
    today.getMonth() > birthDate.getUTCMonth() ||
    (today.getMonth() === birthDate.getUTCMonth() &&
      today.getDate() >= birthDate.getUTCDate());
  const ageInYears =
    today.getFullYear() - birthDate.getUTCFullYear() - (birthdayPassed ? 0 : 1);
  return ageInYears >= minAgeYears ? null : messages.tooYoung;
}
