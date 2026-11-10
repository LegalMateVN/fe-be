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
  String get loginTitle => 'Sign in';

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

  @override
  String get tabAssistant => 'AI assistant';

  @override
  String get loadError => 'Couldn\'t load this.';

  @override
  String get seeAll => 'See all';

  @override
  String get allAreas => 'All areas';

  @override
  String get allProvinces => 'All regions';

  @override
  String get homeHeroBody =>
      'Ask the AI assistant for the rules with their sources, or pick a lawyer to advise you.';

  @override
  String get homeInstantTitle => 'Consult now';

  @override
  String get homeInstantBody => 'Lawyers online now';

  @override
  String get homeBookTitle => 'Book a time';

  @override
  String get homeBookBody => 'Pick a lawyer and a time';

  @override
  String get homeAiTitle => 'Ask the AI assistant';

  @override
  String get homeAiBody => 'Instant answers with legal sources';

  @override
  String get homeLawyersTitle => 'Top-rated lawyers';

  @override
  String get lawyersEmptyArea => 'No lawyers in this area yet.';

  @override
  String get lawyersError => 'Couldn\'t load the lawyers.';

  @override
  String get lawyersEmpty => 'No lawyers match these filters.';

  @override
  String get lawyerSearchTitle => 'Find a lawyer';

  @override
  String get lawyerSearchPlaceholder => 'Search by name...';

  @override
  String lawyerResultCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count lawyers',
      one: '1 lawyer',
    );
    return '$_temp0';
  }

  @override
  String get filters => 'Filters';

  @override
  String get filterArea => 'Practice area';

  @override
  String get filterProvince => 'Region';

  @override
  String get filterPrice => 'Price';

  @override
  String get filterRating => 'Rating';

  @override
  String get clearFilters => 'Clear filters';

  @override
  String get applyFilters => 'Apply';

  @override
  String priceUnder(String amount) {
    return 'Under $amount';
  }

  @override
  String priceOver(String amount) {
    return '$amount and up';
  }

  @override
  String priceBetween(String min, String max) {
    return '$min – $max';
  }

  @override
  String ratingAtLeast(String n) {
    return '$n stars and up';
  }

  @override
  String get sortRating => 'Highest rated';

  @override
  String get sortReviews => 'Most reviewed';

  @override
  String get sortExperience => 'Most experienced';

  @override
  String get sortPriceAsc => 'Price: low to high';

  @override
  String get sortPriceDesc => 'Price: high to low';

  @override
  String get statusAvailableNow => 'Available now';

  @override
  String get statusOnline => 'Online';

  @override
  String get statusBusy => 'In a consultation';

  @override
  String get statusOffline => 'Offline';

  @override
  String get lawyerPrefix => 'Lawyer';

  @override
  String lawyerYears(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n years',
      one: '1 year',
    );
    return '$_temp0 of experience';
  }

  @override
  String lawyerReviewCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count reviews',
      one: '1 review',
    );
    return '($_temp0)';
  }

  @override
  String get lawyerNoReviews => 'No reviews yet';

  @override
  String lawyerPriceFrom(String price) {
    return 'From $price';
  }

  @override
  String get lawyerNotFound =>
      'This profile doesn\'t exist or the lawyer is inactive.';

  @override
  String completedSessions(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count consultations',
      one: '1 consultation',
    );
    return '$_temp0 completed';
  }

  @override
  String get notAccepting => 'This lawyer isn\'t taking new requests for now.';

  @override
  String get about => 'About';

  @override
  String get practiceInfo => 'Practice details';

  @override
  String get barAssociation => 'Bar association';

  @override
  String get lawFirm => 'Law firm';

  @override
  String get province => 'Region';

  @override
  String get experience => 'Experience';

  @override
  String yearsValue(int n) {
    String _temp0 = intl.Intl.pluralLogic(
      n,
      locale: localeName,
      other: '$n years',
      one: '1 year',
    );
    return '$_temp0';
  }

  @override
  String get memberSince => 'Member since';

  @override
  String get verifiedNote =>
      'LegalMateVN checked the practising certificate and bar card before listing this profile.';

  @override
  String get practiceAreas => 'Practice areas';

  @override
  String get services => 'Services & fees';

  @override
  String get servicesEmpty => 'This lawyer has no services yet.';

  @override
  String minutes(int n) {
    return '$n min';
  }

  @override
  String get channelChatOnly => 'Chat only';

  @override
  String get channelChatAndCall => 'Chat + call';

  @override
  String get instantBadge => 'Instant consultation';

  @override
  String get work => 'Work';

  @override
  String get education => 'Education';

  @override
  String get present => 'present';

  @override
  String get reviewsTitle => 'Client reviews';

  @override
  String get reviewsEmpty =>
      'No reviews yet. Reviews come only after a completed consultation.';

  @override
  String get reviewsMore => 'More reviews';

  @override
  String get anonymousReviewer => 'Anonymous client';

  @override
  String get priceFromLabel => 'From';

  @override
  String get bookConsultation => 'Book a consultation';

  @override
  String get bookingComingSoon =>
      'Booking in the app is coming in a later update. You can book on the web for now.';

  @override
  String get assistantSignIn =>
      'Sign in to ask the AI assistant and keep your conversations.';

  @override
  String assistantGreeting(String name) {
    return 'Hello $name';
  }

  @override
  String get assistantWelcome => 'How can I help you with legal matters today?';

  @override
  String get tryAsking => 'Try asking';

  @override
  String suggestionQuestion(String title) {
    return 'What does the law say about “$title”?';
  }

  @override
  String suggestionCrimeQuestion(String title) {
    return 'What is the penalty for “$title”?';
  }

  @override
  String get assistantPlaceholder => 'Ask me anything...';

  @override
  String get aiDisclaimer =>
      'AI can produce inaccurate information. Please verify important details.';

  @override
  String get send => 'Send';

  @override
  String get stopAnswer => 'Stop answering';

  @override
  String get newChat => 'New conversation';

  @override
  String get noChats => 'No conversations yet.';

  @override
  String get pinnedChats => 'Pinned';

  @override
  String get recentChats => 'Recent';

  @override
  String get untitledChat => 'New conversation';

  @override
  String get deleteChatHint => 'Long-press a conversation to delete it.';

  @override
  String get deleteChatTitle => 'Delete this conversation?';

  @override
  String deleteChatBody(String title) {
    return '\"$title\" will be deleted for good.';
  }

  @override
  String get delete => 'Delete';

  @override
  String get thinking => 'Thinking...';

  @override
  String get answerError => 'No answer came back. Please try again.';

  @override
  String get sources => 'Sources';

  @override
  String suggestAreaTitle(String area) {
    return '$area lawyers who can help';
  }

  @override
  String get suggestTopTitle => 'Top-rated lawyers who can help';

  @override
  String suggestSeeArea(String area) {
    return 'See all $area lawyers';
  }

  @override
  String get suggestSeeAll => 'Find a lawyer';

  @override
  String get draftTitle => 'Pre-filled booking';

  @override
  String get draftInstant => 'Right away, once the lawyer accepts';

  @override
  String get draftOpenProfile => 'See the lawyer\'s profile';

  @override
  String get accountSignInTitle => 'Your account';

  @override
  String get assistantSignInTitle => 'AI legal assistant';

  @override
  String get authHello => 'Hello!';

  @override
  String get authGreeting => 'Welcome\nback,';

  @override
  String get createAccount => 'Create an account';

  @override
  String get changePassword => 'Change password';

  @override
  String get chatHistory => 'Conversations';

  @override
  String get comingSoonShort => 'Coming soon';

  @override
  String get comingSoonTitle => 'On its way';

  @override
  String get consultationsDone => 'Consultations done';

  @override
  String get draftService => 'Service';

  @override
  String get draftDuration => 'Length';

  @override
  String get draftPrice => 'Price';

  @override
  String get draftTime => 'Time';

  @override
  String get editProfile => 'Edit details';

  @override
  String get emailVerified => 'Email verified';

  @override
  String get forgotPasswordHeading => 'Reset your password';

  @override
  String get homePromoTitle => 'Legal advice\nin one tap';

  @override
  String get homeSearchHint => 'Find a lawyer, an area...';

  @override
  String lawyerHello(String name) {
    return 'Hello, $name';
  }

  @override
  String get lawyerProfileTitle => 'Lawyer profile';

  @override
  String get lawyerSchedule => 'Schedule';

  @override
  String get lawyerServices => 'Services';

  @override
  String get lawyersEmptyHint => 'Try fewer filters or another name.';

  @override
  String get notAcceptingShort => 'Not taking requests';

  @override
  String get notifications => 'Notifications';

  @override
  String get personalInfo => 'Personal details';

  @override
  String get profileApproved => 'Profile approved';

  @override
  String get profileApprovedHint =>
      'Clients can see your profile and book you.';

  @override
  String get profilePending => 'Profile under review';

  @override
  String get profilePendingHint =>
      'LegalMateVN is checking your certificate and documents.';

  @override
  String get profileRejected => 'Profile rejected';

  @override
  String get profileRejectedHint =>
      'Update your profile as advised and submit it again.';

  @override
  String get profileDraft => 'Complete your profile';

  @override
  String get profileDraftHint =>
      'Fill it in, upload your documents and submit it to take clients.';

  @override
  String get reviewsEmptyTitle => 'No reviews yet';

  @override
  String get ruleLength => 'At least 8 characters';

  @override
  String get ruleLowercase => 'A lowercase letter';

  @override
  String get ruleUppercase => 'An uppercase letter';

  @override
  String get ruleDigit => 'A number';

  @override
  String get ruleSpecial => 'A special character';

  @override
  String get settings => 'Settings';

  @override
  String get signInPromptTitle => 'You\'re not signed in';

  @override
  String get sortBy => 'Sort by';

  @override
  String get tabAssistantShort => 'AI';

  @override
  String get tabOverview => 'Overview';

  @override
  String get walletBalance => 'Wallet balance';

  @override
  String get tabConsultationsShort => 'Bookings';
}
