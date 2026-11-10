// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for English (`en`).
class AppLocalizationsEn extends AppLocalizations {
  AppLocalizationsEn([String locale = 'en']) : super(locale);

  @override
  String get appName => 'LegalMateVN';

  @override
  String get connectionError =>
      'Unable to connect to the server. Please try again later.';

  @override
  String get email => 'Email';

  @override
  String get password => 'Password';

  @override
  String get confirmPassword => 'Confirm password';

  @override
  String get showPassword => 'Show password';

  @override
  String get hidePassword => 'Hide password';

  @override
  String get fullName => 'Full name';

  @override
  String get namePlaceholder => 'John Doe';

  @override
  String get phone => 'Phone number';

  @override
  String get dateOfBirth => 'Date of birth';

  @override
  String get minPasswordPlaceholder => 'At least 8 characters';

  @override
  String get confirmPasswordPlaceholder => 'Re-enter your password';

  @override
  String get passwordHint =>
      'At least 8 characters, including uppercase, lowercase, a number and a special character.';

  @override
  String get signIn => 'Sign in';

  @override
  String get signingIn => 'Signing in...';

  @override
  String get signOut => 'Log out';

  @override
  String get signOutTitle => 'Log out?';

  @override
  String get signOutBody => 'Are you sure you want to log out of this account?';

  @override
  String get cancel => 'Cancel';

  @override
  String get register => 'Register';

  @override
  String get registering => 'Creating account...';

  @override
  String get loginTitle => 'Sign in to LegalMateVN';

  @override
  String get loginSubtitle => 'For clients and lawyers alike';

  @override
  String get noAccount => 'Don\'t have an account?';

  @override
  String get hasAccount => 'Already have an account?';

  @override
  String get forgotPassword => 'Forgot password?';

  @override
  String get registerTitle => 'Register for LegalMateVN';

  @override
  String get registerSubtitle =>
      'Create an account to book consultations with lawyers';

  @override
  String get registerAsClient => 'Client';

  @override
  String get registerAsLawyer => 'Lawyer';

  @override
  String get lawyerRegisterHint =>
      'After registering, sign in to complete your professional profile and submit it for review.';

  @override
  String get registerError =>
      'Unable to create the account. Please try again later.';

  @override
  String get forgotPasswordTitle => 'Forgot password';

  @override
  String get forgotPasswordSubtitle =>
      'Enter your registered email and we\'ll send you password reset instructions.';

  @override
  String get forgotPasswordSubmit => 'Send request';

  @override
  String get backToLogin => 'Back to sign-in';

  @override
  String get verifySentTitle => 'Check your email';

  @override
  String verifySentBody(String email) {
    return 'We sent a confirmation link to $email. Open it to activate your account, then come back to the app to sign in.';
  }

  @override
  String get verifySentHint =>
      'Can\'t find it? Look in Spam or Promotions, or send it again.';

  @override
  String get verifyResend => 'Send the confirmation email again';

  @override
  String verifyResendIn(int seconds) {
    return 'Send again in ${seconds}s';
  }

  @override
  String adminUseWeb(String url) {
    return 'Admin accounts can\'t be used in the app. Please sign in to the admin area on the web: $url';
  }

  @override
  String get validationEmailRequired => 'Email is required';

  @override
  String get validationEmailInvalid => 'Invalid email format';

  @override
  String get validationPasswordRequired => 'Password is required';

  @override
  String get validationNameRequired => 'Full name is required';

  @override
  String get validationNameTooShort =>
      'Full name must be at least 4 characters';

  @override
  String get validationPhoneRequired => 'Phone number is required';

  @override
  String get validationPhoneInvalid =>
      'Phone number must be a valid Vietnamese phone number';

  @override
  String get validationDobRequired => 'Date of birth is required';

  @override
  String get validationDobTooYoung => 'You must be at least 14 years old';

  @override
  String get validationPasswordTooShort =>
      'Password must be at least 8 characters';

  @override
  String get validationPasswordWeak =>
      'Password must include uppercase, lowercase, a number and a special character';

  @override
  String get validationConfirmPasswordRequired =>
      'Please re-enter the password';

  @override
  String get validationPasswordMismatch => 'Passwords do not match.';

  @override
  String get tabHome => 'Home';

  @override
  String get tabLawyers => 'Lawyers';

  @override
  String get tabConsultations => 'Appointments';

  @override
  String get tabMessages => 'Messages';

  @override
  String get tabEarnings => 'Earnings';

  @override
  String get tabAccount => 'Account';

  @override
  String get comingSoon => 'This screen is coming in a later update.';

  @override
  String get homeGuestTitle => 'Legal advice from verified lawyers';

  @override
  String get homeGuestBody =>
      'Sign in to book, consult right away and message lawyers.';

  @override
  String homeGreeting(String name) {
    return 'Hello, $name';
  }

  @override
  String get signInPrompt => 'Sign in to see this section.';

  @override
  String get lawyerArea => 'Lawyer area';

  @override
  String get roleClient => 'Client';

  @override
  String get roleLawyer => 'Lawyer';

  @override
  String get retry => 'Try again';
}
