import '../l10n/generated/app_localizations.dart';
import '../utils/validation.dart';

// Field validators for TextFormField, with the messages of the web forms.
extension ValidationMessages on AppLocalizations {
  String? emailError(String? value) => switch (validateEmail(value ?? '')) {
    EmailError.required => validationEmailRequired,
    EmailError.invalid => validationEmailInvalid,
    null => null,
  };

  String? phoneError(String? value) => switch (validatePhone(value ?? '')) {
    PhoneError.required => validationPhoneRequired,
    PhoneError.invalid => validationPhoneInvalid,
    null => null,
  };

  String? passwordError(String? value) =>
      switch (validatePassword(value ?? '')) {
        PasswordError.required => validationPasswordRequired,
        PasswordError.tooShort => validationPasswordTooShort,
        PasswordError.weak => validationPasswordWeak,
        null => null,
      };

  String? nameError(String? value) {
    final name = value?.trim() ?? '';
    if (name.isEmpty) return validationNameRequired;
    return name.length < minNameLength ? validationNameTooShort : null;
  }

  String? dateOfBirthError(DateTime? value) =>
      switch (validateDateOfBirth(value)) {
        DateOfBirthError.required => validationDobRequired,
        DateOfBirthError.tooYoung => validationDobTooYoung,
        null => null,
      };
}
