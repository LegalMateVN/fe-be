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
  String get homeAllServices => 'All services';

  @override
  String get allAreas => 'All areas';

  @override
  String get allProvinces => 'All regions';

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
  String get consultationDetailTitle => 'Consultation details';

  @override
  String get lawyerServicesTitle => 'Services';

  @override
  String get lawyerScheduleTitle => 'Open hours';

  @override
  String get lawyerPracticeTitle => 'Practice profile';

  @override
  String get lawyerPreviewTitle => 'Public page preview';

  @override
  String get bookingModeScheduled => 'Schedule';

  @override
  String get bookingModeInstant => 'Consult now';

  @override
  String get bookingStepService => 'Choose a service';

  @override
  String get bookingStepTime => 'Choose a day and time';

  @override
  String get bookingStepProblem => 'Describe your issue';

  @override
  String get bookingProblemLabel => 'Your issue';

  @override
  String get bookingProblemHint =>
      'Summarize what happened, your main question and the documents you have, so the lawyer can prepare.';

  @override
  String bookingNoSlots(int days) {
    return 'No open times for this service in the next $days days.';
  }

  @override
  String get bookingAvailabilityError => 'Couldn\'t load open times.';

  @override
  String get bookingNoScheduledServices =>
      'This lawyer has no bookable services yet.';

  @override
  String get bookingNoInstantServices =>
      'This lawyer doesn\'t offer instant consultations.';

  @override
  String bookingInstantReady(int minutes) {
    return 'The lawyer is available and will respond within $minutes min.';
  }

  @override
  String get bookingInstantUnavailable =>
      'The lawyer isn\'t available right now. You can schedule instead.';

  @override
  String get bookingNotAccepting =>
      'This lawyer isn\'t taking new requests right now.';

  @override
  String get bookingPrefilledAssistant =>
      'The AI assistant filled this in from your conversation. Check it, then book.';

  @override
  String get bookingPrefilledRebook =>
      'The package and the channel of your last consultation are already picked. Choose a time and book.';

  @override
  String get bookingPrefillSlotGone =>
      'The time the AI assistant picked is no longer free — please pick another.';

  @override
  String get bookingSummaryService => 'Service';

  @override
  String get bookingSummaryTime => 'Time';

  @override
  String get bookingSummaryTimeNow => 'As soon as the lawyer accepts';

  @override
  String get bookingSummaryChannel => 'Channel';

  @override
  String get bookingSummaryTotal => 'Total';

  @override
  String get bookingChannelChat => 'Chat';

  @override
  String get bookingSubmitScheduled => 'Send booking request';

  @override
  String get bookingSubmitInstant => 'Request a consultation now';

  @override
  String get bookingRulesTitle => 'Good to know';

  @override
  String get bookingRuleWallet =>
      'Paid from your LegalMateVN wallet. The platform holds the money and only releases it to the lawyer once the consultation is completed.';

  @override
  String bookingRuleRespond(int hours, int minutes) {
    return 'The lawyer responds within $hours hours ($minutes min for instant requests). Declined or unanswered requests are fully refunded.';
  }

  @override
  String bookingRuleCancel(int minutes) {
    return 'Cancel at least $minutes minutes before the start for a full refund.';
  }

  @override
  String get bookingRuleSummary =>
      'After the session, the lawyer sends you a written summary, the legal basis and recommendations.';

  @override
  String get bookingSignIn => 'Sign in to book a consultation with a lawyer.';

  @override
  String get bookingConfirmTitle => 'Confirm your booking';

  @override
  String get bookingConfirmInstantTitle => 'Confirm your instant request';

  @override
  String get bookingConfirmDescription =>
      'Check the details before the request goes to the lawyer.';

  @override
  String get bookingLawyer => 'Lawyer';

  @override
  String get bookingBalance => 'Wallet balance';

  @override
  String get bookingBalanceAfter => 'Balance after booking';

  @override
  String get bookingWalletError => 'Could not load your wallet balance.';

  @override
  String bookingInsufficient(String amount) {
    return 'Your wallet is short by $amount.';
  }

  @override
  String get bookingTopUp => 'Top up';

  @override
  String get bookingHoldNotice =>
      'The platform holds the money and refunds it in full if the lawyer declines or does not answer in time.';

  @override
  String bookingInstantHoldNotice(int minutes) {
    return 'The amount is held until the consultation ends. The lawyer has $minutes minutes to accept; if they decline or don\'t make it in time, you get a full refund.';
  }

  @override
  String get bookingConfirm => 'Confirm and pay';

  @override
  String get bookingConfirmInstant => 'Send request';

  @override
  String get bookingBack => 'Back';

  @override
  String get bookingError => 'Could not send the request, please try again.';

  @override
  String get bookingSuccessTitle => 'Booking request sent';

  @override
  String bookingSuccessBody(
    String lawyerName,
    String respondBy,
    String amount,
  ) {
    return '$lawyerName will confirm by $respondBy. $amount is held from your wallet and refunded in full if the request is declined or expires.';
  }

  @override
  String get bookingClose => 'Close';

  @override
  String get bookingViewConsultation => 'View booking';

  @override
  String get bookingDraftOpen => 'Open the booking form';

  @override
  String get bookingDraftNote =>
      'Check it and book it yourself — your wallet is only charged once you confirm.';

  @override
  String get consultationStatusRequested => 'Awaiting confirmation';

  @override
  String get consultationStatusConfirmed => 'Confirmed';

  @override
  String get consultationStatusInProgress => 'In progress';

  @override
  String get consultationStatusAwaitingSummary => 'Awaiting outcome';

  @override
  String get consultationStatusRejected => 'Declined';

  @override
  String get consultationStatusExpired => 'Expired';

  @override
  String get consultationStatusCancelled => 'Cancelled';

  @override
  String get consultationStatusCompleted => 'Completed';

  @override
  String get consultationStatusDisputed => 'Disputed';

  @override
  String get consultationDeletedAccount => 'Deleted account';

  @override
  String get consultationPaid => 'Paid';

  @override
  String get consultationProblemTitle => 'Your issue';

  @override
  String get consultationSignIn => 'Sign in to see your bookings.';

  @override
  String consultationCancelUntil(String time) {
    return 'Can be cancelled until $time, fully refunded.';
  }

  @override
  String get consultationCancelInstantHint =>
      'You can withdraw the request until the lawyer accepts it, for a full refund.';

  @override
  String get consultationCancel => 'Cancel booking';

  @override
  String get consultationWithdraw => 'Withdraw request';

  @override
  String get consultationCancelTitle => 'Cancel this booking?';

  @override
  String get consultationWithdrawTitle => 'Withdraw this instant request?';

  @override
  String consultationCancelDescription(String amount) {
    return '$amount goes back to your wallet right away.';
  }

  @override
  String get consultationReasonLabel =>
      'Reason (optional, the lawyer will see it)';

  @override
  String get consultationCancelError => 'That didn\'t work, please try again.';

  @override
  String consultationRefunded(String amount) {
    return '$amount was refunded to your wallet.';
  }

  @override
  String consultationReason(String reason) {
    return 'Reason: $reason';
  }

  @override
  String consultationNoticeRequested(String time) {
    return 'Waiting for the lawyer to confirm by $time. If they decline or don\'t answer in time, you get a full refund.';
  }

  @override
  String get consultationNoticeInstantRequested =>
      'Waiting for the lawyer to accept your instant request. Time left:';

  @override
  String get consultationNoticeInstantRunningOut =>
      'The lawyer didn\'t accept in time, refunding you…';

  @override
  String get consultationNoticeConfirmed =>
      'The lawyer confirmed. You\'ll get a reminder before the start.';

  @override
  String get consultationNoticeInProgress =>
      'The consultation is in progress. Afterwards the lawyer sends you the outcome.';

  @override
  String get consultationNoticeAwaitingSummary =>
      'The consultation is over and its room has closed. The lawyer will send you the outcome; the money stays held until then.';

  @override
  String get consultationNoticeLawyerNoShow =>
      'The lawyer did not turn up, so the booking was cancelled.';

  @override
  String get consultationAbsenceTitle => 'The lawyer has not turned up';

  @override
  String consultationAbsenceWaiting(String time) {
    return 'The lawyer has not messaged or called you yet. If they still have not by $time, you may cancel with a 100% refund.';
  }

  @override
  String consultationAbsenceCancellable(String amount) {
    return 'The lawyer still has not messaged or called you. You may cancel and get $amount back in your wallet.';
  }

  @override
  String get consultationAbsenceCancel => 'Cancel and refund';

  @override
  String get consultationAbsenceConfirmTitle =>
      'Cancel because the lawyer did not turn up?';

  @override
  String consultationAbsenceConfirmMessage(String amount) {
    return 'The booking is cancelled, $amount goes back to your wallet at once, and it counts as the lawyer\'s no-show.';
  }

  @override
  String consultationNoticeCompleted(String time) {
    return 'Completed at $time.';
  }

  @override
  String get consultationNoticeDisputeRefunded =>
      'Your dispute was upheld; see the refund under Reports and disputes.';

  @override
  String get consultationNoticeRejected => 'The lawyer declined this request.';

  @override
  String get consultationNoticeExpired =>
      'The lawyer did not answer in time, so the request was cancelled.';

  @override
  String get consultationNoticeInstantExpired =>
      'The lawyer didn\'t accept the request in time.';

  @override
  String get consultationNoticeCancelledByYou => 'You cancelled this booking.';

  @override
  String get consultationNoticeCancelledByLawyer =>
      'The lawyer cancelled this booking.';

  @override
  String get consultationNoticeCancelledByAdmin =>
      'LegalMateVN cancelled this booking.';

  @override
  String get consultationNoticeDisputed => 'This booking is under dispute.';

  @override
  String get consultationFindAnother => 'Find another lawyer available now';

  @override
  String get consultationsTitle => 'My bookings';

  @override
  String get consultationsTabUpcoming => 'Upcoming';

  @override
  String get consultationsTabPast => 'Past';

  @override
  String get consultationsEmptyUpcoming => 'You have no upcoming bookings.';

  @override
  String get consultationsEmptyPast => 'No past bookings yet.';

  @override
  String get consultationsBookCta => 'Book a lawyer';

  @override
  String get consultationsLoadError => 'Could not load the bookings.';

  @override
  String consultationsWaitingUntil(String time) {
    return 'Lawyer confirms by $time';
  }

  @override
  String get consultationChatHint =>
      'The messages of this consultation live in your inbox; open them to talk.';

  @override
  String get consultationChatOpen => 'Open messages';

  @override
  String get consultationCallOpen => 'Call the lawyer';

  @override
  String get consultationOutcomeTitle => 'Consultation outcome';

  @override
  String get consultationOutcomeSummary => 'Summary';

  @override
  String get consultationOutcomeLegalBasis => 'Legal basis';

  @override
  String get consultationOutcomeRecommendations => 'Recommendations';

  @override
  String get consultationRebookTitle => 'Talk to this lawyer again';

  @override
  String get consultationRebookHint =>
      'The consultation is over, so its room is only there to read back. To write or call again, book a new consultation with this lawyer.';

  @override
  String get consultationRebookCta => 'Book again';

  @override
  String get consultationRebookUnavailable =>
      'This lawyer is not taking new requests at the moment. You can look for another lawyer in the same field.';

  @override
  String get consultationRebookNoService =>
      'This lawyer has no package on offer at the moment. You can look for another lawyer in the same field.';

  @override
  String get consultationReviewTitle => 'Rate the consultation';

  @override
  String get consultationReviewPrompt =>
      'Your review helps others pick the right lawyer.';

  @override
  String get consultationReviewYours => 'Your review';

  @override
  String get consultationReviewRatingRequired =>
      'Please pick a number of stars';

  @override
  String get consultationReviewCommentLabel => 'Comment (optional)';

  @override
  String get consultationReviewCommentHint =>
      'Was the advice clear and to the point?';

  @override
  String get consultationReviewAnonymous => 'Review anonymously';

  @override
  String get consultationReviewAnonymousHint =>
      'Your name isn\'t shown on the lawyer\'s page. The lawyer still knows which consultation it is about.';

  @override
  String get consultationReviewAnonymousBadge => 'Anonymous';

  @override
  String get consultationReviewHidden =>
      'An admin hid this review from the lawyer\'s page.';

  @override
  String get consultationReviewSubmit => 'Send review';

  @override
  String get consultationReviewSave => 'Save changes';

  @override
  String get consultationReviewEdit => 'Edit';

  @override
  String get consultationReportsTitle => 'Reports and disputes';

  @override
  String consultationDisputeHint(String time) {
    return 'If the consultation wasn\'t what was promised, you can dispute it until $time. The lawyer\'s earning is held until an admin decides.';
  }

  @override
  String get consultationReportOpen => 'Report the lawyer';

  @override
  String get consultationDisputeOpen => 'Dispute, ask for a refund';

  @override
  String get consultationReportTitle => 'Report the lawyer';

  @override
  String get consultationReportDescription =>
      'An admin will look into it and get back to you. The lawyer doesn\'t see this report.';

  @override
  String get consultationDisputeTitle => 'Dispute the consultation';

  @override
  String consultationDisputeDescription(String amount) {
    return 'An admin will look into it and may refund part or all of $amount. The lawyer will see what you write.';
  }

  @override
  String get consultationReportCategoryLabel => 'What is it about';

  @override
  String get consultationReportCategoryRequired =>
      'Please pick what it is about';

  @override
  String get consultationReportDetailsLabel => 'Details';

  @override
  String get consultationDisputeLabel => 'What fell short in the consultation?';

  @override
  String consultationReportTooShort(int min) {
    return 'Please write at least $min characters';
  }

  @override
  String get consultationReportSubmit => 'Send report';

  @override
  String get consultationDisputeSubmit => 'Send dispute';

  @override
  String get consultationReportAdminAnswer => 'Admin\'s answer';

  @override
  String consultationReportRefunded(String amount) {
    return '$amount refunded to you';
  }

  @override
  String get consultationReportCategoryMisconduct => 'Misconduct, attitude';

  @override
  String get consultationReportCategoryQuality => 'Quality of advice';

  @override
  String get consultationReportCategoryDispute => 'Dispute, refund request';

  @override
  String get consultationReportCategoryOther => 'Other';

  @override
  String get consultationReportStatusOpen => 'Waiting';

  @override
  String get consultationReportStatusReviewing => 'Under review';

  @override
  String get consultationReportStatusResolved => 'Handled';

  @override
  String get consultationReportStatusDismissed => 'Dismissed';

  @override
  String get consultationDisputeSectionTitle => 'Refund dispute';

  @override
  String get consultationDisputeClosed =>
      'The dispute window for this consultation is over.';

  @override
  String get consultationReportHint =>
      'Report misconduct, attitude or the quality of the advice. An admin looks into it; the lawyer doesn\'t see it.';

  @override
  String get consultationsTabInProgress => 'In progress';

  @override
  String get consultationsEmptyInProgress =>
      'No consultation is in progress right now.';

  @override
  String get consultationsTabAwaitingSummary => 'Awaiting outcome';

  @override
  String get consultationsEmptyAwaitingSummary =>
      'No consultation is waiting for the lawyer\'s outcome.';

  @override
  String get lawyerAvailableNow => 'Ready for instant consultations';

  @override
  String get lawyerAvailableNowHint =>
      'Turn this on so clients can ask you for an instant consultation.';

  @override
  String get lawyerAvailableNowOffline =>
      'You are offline. Pull to refresh or reopen the app to connect.';

  @override
  String get lawyerAvailableNowFailed =>
      'Could not change the status. Please try again.';

  @override
  String get lawyerTodoTitle => 'To do';

  @override
  String get lawyerTodoEmpty => 'Nothing is waiting for you.';

  @override
  String lawyerTodoRequests(int count) {
    return '$count request(s) waiting for your answer';
  }

  @override
  String lawyerTodoOutcome(int count) {
    return '$count consultation(s) over, waiting for your outcome';
  }

  @override
  String lawyerTodoUpcoming(int count) {
    return '$count accepted consultation(s)';
  }

  @override
  String get lawyerTodoNext => 'Next';

  @override
  String get lawyerTodoLoadError => 'Could not load your to-dos.';

  @override
  String get lawyerEarningsAvailable => 'Withdrawable';

  @override
  String get lawyerEarningsPending => 'Waiting';

  @override
  String lawyerEarningsPendingNext(String date) {
    return 'The next one arrives $date.';
  }

  @override
  String lawyerEarningsUpcoming(int count, String amount) {
    return '$count consultation(s) under way would pay $amount once completed. That money is held, not yours yet.';
  }

  @override
  String get lawyerConsultationsTitle => 'Bookings';

  @override
  String get lawyerConsultationsTabRequests => 'New requests';

  @override
  String get lawyerConsultationsEmptyRequests =>
      'No requests waiting for your answer.';

  @override
  String get lawyerConsultationsEmptyUpcoming => 'No upcoming consultations.';

  @override
  String get lawyerConsultationsEmptyInProgress =>
      'No consultation is in progress right now.';

  @override
  String get lawyerConsultationsTabAwaitingSummary => 'Outcome to send';

  @override
  String get lawyerConsultationsEmptyAwaitingSummary =>
      'No consultation is waiting for your outcome.';

  @override
  String get lawyerConsultationsEmptyPast => 'No past consultations yet.';

  @override
  String lawyerConsultationsAnswerBy(String time) {
    return 'Answer by $time';
  }

  @override
  String get lawyerConsultationEarning => 'You earn';

  @override
  String get lawyerConsultationClient => 'Client';

  @override
  String get lawyerConsultationClientPays => 'Client pays';

  @override
  String get lawyerConsultationPlatformFee => 'Platform fee';

  @override
  String get lawyerConsultationAccept => 'Accept';

  @override
  String get lawyerConsultationReject => 'Decline';

  @override
  String get lawyerConsultationCancel => 'Cancel booking';

  @override
  String get lawyerConsultationRejectTitle => 'Decline this request?';

  @override
  String get lawyerConsultationRejectDescription =>
      'The client is refunded in full right away.';

  @override
  String get lawyerConsultationCancelTitle => 'Cancel an accepted booking?';

  @override
  String get lawyerConsultationCancelDescription =>
      'The client is refunded in full, and the cancellation counts on your profile.';

  @override
  String get lawyerConsultationReasonOptional =>
      'Reason (optional, the client will see it)';

  @override
  String get lawyerConsultationReasonRequired =>
      'Reason (the client will see it)';

  @override
  String get lawyerConsultationReasonMissing => 'Please tell the client why';

  @override
  String get lawyerConsultationActionError =>
      'That didn\'t work, please try again.';

  @override
  String get lawyerOutcomeOpen => 'Send the outcome';

  @override
  String get lawyerOutcomeDescription =>
      'The client keeps this as their record. Sending it completes the consultation and moves your earning to your pending balance.';

  @override
  String get lawyerOutcomeSubmit => 'Send and complete';

  @override
  String get lawyerOutcomeIncomplete => 'Please fill in all three parts.';

  @override
  String get lawyerOutcomeSummaryHint =>
      'What was discussed and the main conclusions.';

  @override
  String get lawyerOutcomeLegalBasisHint => 'The laws and articles that apply.';

  @override
  String get lawyerOutcomeRecommendationsHint =>
      'What the client should do next.';

  @override
  String lawyerNoticeRequested(String time) {
    return 'The client is waiting for your answer by $time. After that the request is cancelled and the client refunded.';
  }

  @override
  String get lawyerNoticeInstantRequested =>
      'The client is waiting for you to accept an instant consultation. Time left:';

  @override
  String get lawyerNoticeConfirmed =>
      'You accepted. The consultation starts on time by itself; both of you get a reminder before.';

  @override
  String get lawyerNoticeInProgress =>
      'In progress. Talk with the client in the chat room; afterwards, send the outcome to complete it.';

  @override
  String get lawyerNoticeOverdue =>
      'The time is up. Send the outcome to complete the consultation and get your earning.';

  @override
  String lawyerNoticeReleased(String amount, String time) {
    return 'Completed. $amount waits until $time, then moves to your withdrawable balance.';
  }

  @override
  String lawyerNoticeSettled(String amount) {
    return 'Completed. $amount is in your withdrawable balance.';
  }

  @override
  String get lawyerNoticeFullyRefunded =>
      'The dispute was upheld: the client was refunded in full and there is no earning for this consultation.';

  @override
  String lawyerNoticePartlyRefunded(String refund) {
    return 'The dispute was partly upheld: $refund refunded to the client, the rest of your earning is in your withdrawable balance.';
  }

  @override
  String get lawyerNoticeRejected =>
      'You declined this request. The client was refunded.';

  @override
  String get lawyerNoticeExpired =>
      'The request was cancelled because it wasn\'t answered in time. The client was refunded.';

  @override
  String get lawyerNoticeCancelledByYou =>
      'You cancelled this booking. The client was refunded.';

  @override
  String get lawyerNoticeCancelledByClient =>
      'The client cancelled this booking.';

  @override
  String get lawyerNoticeNoShow =>
      'Cancelled because you did not message or call the client during the consultation. The client was refunded and the no-show is on your record.';

  @override
  String get lawyerNoticeCancelledByAdmin =>
      'LegalMateVN cancelled this booking. The client was refunded.';

  @override
  String get lawyerNoticeDisputed =>
      'The client opened a dispute about this consultation.';

  @override
  String get lawyerDisputeTitle => 'The client\'s dispute';

  @override
  String get lawyerClientReviewTitle => 'The client\'s review';

  @override
  String get lawyerInstantTitle => 'Instant consultation request';

  @override
  String lawyerInstantDescription(String name) {
    return '$name wants a consultation now. Time left:';
  }

  @override
  String get lawyerInstantTimeUp => 'time is up';

  @override
  String get lawyerInstantLater => 'Later';

  @override
  String get lawyerInstantAccept => 'Accept and start';

  @override
  String get lawyerConsultationCallClient => 'Call client';

  @override
  String get lawyerConsultationProblemTitle =>
      'What the client needs advice on';

  @override
  String get lawyerServicesSubtitle =>
      'The packages clients pick when booking you on your profile page.';

  @override
  String get lawyerServicesLoadError => 'Could not load your services.';

  @override
  String get lawyerServicesNotListed =>
      'Your profile isn\'t approved yet, so clients can\'t see your services. You can still prepare them.';

  @override
  String lawyerServicesRules(String min, String max, int step, String fee) {
    return 'Prices from $min to $max, durations in $step-minute steps. The platform takes a $fee% fee per consultation.';
  }

  @override
  String get lawyerServicesAdd => 'Add service';

  @override
  String get lawyerServicesEmpty =>
      'You have no services yet. Add at least one so clients can book you.';

  @override
  String get lawyerServicesNoAreas =>
      'Pick your practice areas in your practice profile before adding a service.';

  @override
  String get lawyerServicesInactive => 'Switched off';

  @override
  String get lawyerServicesToggle => 'Accept bookings for this service';

  @override
  String get lawyerServicesToggleError =>
      'Could not change the service\'s status.';

  @override
  String get lawyerServiceAddTitle => 'Add a service';

  @override
  String get lawyerServiceEditTitle => 'Edit service';

  @override
  String get lawyerServiceFormHint =>
      'The name and price are fixed on each booking, so later edits never change existing bookings.';

  @override
  String get lawyerServiceName => 'Service name';

  @override
  String get lawyerServiceNameHint => 'E.g. Land dispute consultation';

  @override
  String get lawyerServiceArea => 'Practice area';

  @override
  String get lawyerServiceChannel => 'Format';

  @override
  String get lawyerServiceCall => 'Allow calls';

  @override
  String get lawyerServiceCallHint =>
      'Clients can always write; turn this on and they may also choose a call when booking.';

  @override
  String get lawyerServiceDuration => 'Duration';

  @override
  String get lawyerServicePrice => 'Price (VND)';

  @override
  String lawyerServicePriceHint(String min, String max) {
    return 'From $min to $max';
  }

  @override
  String get lawyerServiceModes => 'How clients book';

  @override
  String get lawyerServiceScheduled => 'Scheduled';

  @override
  String get lawyerServiceScheduledHint =>
      'Clients pick a time within your open hours';

  @override
  String get lawyerServiceInstant => 'Instant';

  @override
  String get lawyerServiceInstantHint =>
      'Clients send a request while you\'re available for instant consultations';

  @override
  String get lawyerServiceDescription => 'Description (optional)';

  @override
  String get lawyerServiceDescriptionHint =>
      'What the consultation covers, documents to prepare...';

  @override
  String get lawyerServiceSave => 'Save service';

  @override
  String get lawyerServiceRequired =>
      'Please enter a name, pick a practice area and enter a price.';

  @override
  String get lawyerServiceModeError => 'Pick at least one way to book.';

  @override
  String lawyerServicePriceError(String min, String max) {
    return 'The price must be from $min to $max.';
  }

  @override
  String get lawyerServiceSaveError =>
      'Could not save the service, please try again.';

  @override
  String get lawyerServiceEdit => 'Edit';

  @override
  String get lawyerServiceDelete => 'Delete';

  @override
  String get lawyerServiceDeleteTitle => 'Delete this service?';

  @override
  String lawyerServiceDeleteBody(String name) {
    return '$name. Only a service nobody has booked can be deleted. Switch off a booked service so no one books it again.';
  }

  @override
  String get lawyerServiceDeleteConfirm => 'Delete service';

  @override
  String get lawyerServiceDeleteError => 'Could not delete the service.';

  @override
  String get lawyerServiceNotFound => 'This service was not found.';

  @override
  String get lawyerScheduleSubtitle =>
      'Open the time windows you take consultations in. Clients can only book times inside them.';

  @override
  String get lawyerScheduleLoadError => 'Could not load your open hours.';

  @override
  String get lawyerScheduleNotListed =>
      'Your profile isn\'t approved yet, so clients can\'t see your hours.';

  @override
  String get lawyerScheduleAddTitle => 'Open hours';

  @override
  String lawyerScheduleRules(int step, int days) {
    return 'Times in $step-minute steps, within the next $days days.';
  }

  @override
  String get lawyerSchedulePickDays => 'Pick days';

  @override
  String get lawyerSchedulePickDaysHint =>
      'Pick several days (next month too) to open the same hours on each.';

  @override
  String get lawyerScheduleWeekdays => 'Mon – Fri';

  @override
  String get lawyerScheduleClearDays => 'Clear';

  @override
  String get lawyerScheduleToday => 'Today';

  @override
  String get lawyerScheduleFrom => 'From';

  @override
  String get lawyerScheduleTo => 'To';

  @override
  String get lawyerScheduleAddOne => 'Open hours';

  @override
  String lawyerScheduleAddMany(int count) {
    return 'Open on $count days';
  }

  @override
  String get lawyerScheduleNoDays => 'Pick at least one day.';

  @override
  String get lawyerScheduleRangeError =>
      'The end time must be after the start time.';

  @override
  String get lawyerScheduleSaveError => 'Could not open these hours.';

  @override
  String lawyerScheduleAdded(int count) {
    return 'Opened hours on $count day(s).';
  }

  @override
  String get lawyerScheduleUpcoming => 'Your open hours';

  @override
  String lawyerScheduleEmpty(int days) {
    return 'You haven\'t opened any hours in the next $days days.';
  }

  @override
  String get lawyerScheduleDayEmpty => 'Closed';

  @override
  String lawyerScheduleBooked(int count) {
    return '$count booked';
  }

  @override
  String get lawyerScheduleDelete => 'Remove hours';

  @override
  String get lawyerScheduleDeleteBooked =>
      'Remove these hours and cancel the bookings in them';

  @override
  String get lawyerScheduleDeleteError => 'Could not remove these hours.';

  @override
  String get lawyerScheduleForceTitle => 'Remove hours that have bookings';

  @override
  String lawyerScheduleForceDescription(String label, int count) {
    return '$label has $count booking(s). Unanswered requests will be declined and accepted bookings cancelled, which counts towards your cancellations. Clients get a full refund and the reason below.';
  }

  @override
  String get lawyerScheduleForceReason => 'Reason (sent to the clients)';

  @override
  String lawyerScheduleForceConfirm(int count) {
    return 'Cancel $count booking(s) and remove';
  }

  @override
  String get lawyerScheduleForceItemLocked => 'Can no longer be cancelled';

  @override
  String get lawyerScheduleForceLocked =>
      'A booking has started or is past the cancellation deadline, so these hours can\'t be removed yet.';

  @override
  String lawyerScheduleForceDone(int count) {
    return 'Hours removed and $count booking(s) cancelled; the clients have been refunded.';
  }

  @override
  String get lawyerScheduleWeekHeader => 'Mo,Tu,We,Th,Fr,Sa,Su';

  @override
  String get lawyerSchedulePrevMonth => 'Previous month';

  @override
  String get lawyerScheduleNextMonth => 'Next month';

  @override
  String get lawyerScheduleLegendOpen => 'Can pick';

  @override
  String get lawyerScheduleLegendPicked => 'Picked';

  @override
  String get lawyerScheduleLegendClosed => 'Not available';

  @override
  String get lawyerScheduleLegendHasHours => 'Has hours';

  @override
  String get practiceLoadError => 'Could not load your practice profile.';

  @override
  String get practiceIntro =>
      'Complete your professional profile and submit it for administrator review.';

  @override
  String get practicePreviewAction => 'View public page';

  @override
  String get practiceStatusTitle => 'Profile status';

  @override
  String get practiceStatusDraft => 'Draft';

  @override
  String get practiceStatusPending => 'Pending';

  @override
  String get practiceStatusApproved => 'Approved';

  @override
  String get practiceStatusRejected => 'Rejected';

  @override
  String get practiceStatusDraftBody =>
      'Your profile hasn\'t been submitted. Complete the items below, then tap \"Submit for review\".';

  @override
  String get practiceStatusPendingBody =>
      'An administrator is reviewing your profile. It can\'t be edited in the meantime.';

  @override
  String get practiceStatusApprovedBody =>
      'Your profile is approved. Users can now find and hire you.';

  @override
  String get practiceStatusRejectedBody =>
      'Your profile was rejected. Update it based on the reason below and submit it again.';

  @override
  String practiceSubmittedAt(String time) {
    return 'Submitted $time';
  }

  @override
  String practiceRejectionReason(String reason) {
    return 'Reason: $reason';
  }

  @override
  String get practiceChecklistTitle => 'To complete before submitting';

  @override
  String get practiceChecklistComplete =>
      'Your profile is complete and ready to submit';

  @override
  String get practiceSubmit => 'Submit for review';

  @override
  String get practiceResubmit => 'Submit again';

  @override
  String get practiceSubmitError =>
      'Could not submit your profile, please try again.';

  @override
  String get practiceSubmitted =>
      'Profile submitted, an administrator will review it soon.';

  @override
  String get practiceRequirementBio => 'About you';

  @override
  String get practiceRequirementYears => 'Years of experience';

  @override
  String get practiceRequirementLicenseNumber =>
      'Practising certificate number';

  @override
  String get practiceRequirementBarAssociation => 'Bar association';

  @override
  String get practiceRequirementAreas => 'At least 1 practice area';

  @override
  String get practiceRequirementLicenseDocument =>
      'Photo/scan of your practising certificate';

  @override
  String get practiceRequirementBarCardDocument =>
      'Photo/scan of your bar card';

  @override
  String get practiceInfoTitle => 'Professional information';

  @override
  String get practiceInfoSubtitle =>
      'Shown on your public profile once approved.';

  @override
  String get practiceInfoLocked =>
      'Your profile is under review, so editing is locked.';

  @override
  String get practiceLicenseNumber => 'Practising certificate number';

  @override
  String get practiceBarAssociationHint =>
      'e.g. Ho Chi Minh City Bar Association';

  @override
  String get practiceInfoApproved =>
      'Your profile is approved and shows as below.';

  @override
  String get practiceInfoApprovedHint =>
      'To change anything, start a request in the profile update section below. Your profile stays as is until an administrator approves.';

  @override
  String get practiceYears => 'Years of experience';

  @override
  String get practiceYearsInvalid =>
      'Years of experience must be a whole number from 0 to 70';

  @override
  String get practiceProvince => 'Province/city';

  @override
  String get practiceProvinceHint => 'e.g. Ho Chi Minh City';

  @override
  String get practiceLawFirm => 'Law firm';

  @override
  String get practiceLawFirmHint => 'Optional';

  @override
  String get practiceBio => 'About';

  @override
  String get practiceBioHint =>
      'Your experience, strengths and notable cases...';

  @override
  String practiceBioCount(int count, int max) {
    return '$count/$max characters';
  }

  @override
  String get practiceAreasLabel => 'Practice areas';

  @override
  String practiceAreasHint(int max) {
    return 'Pick up to $max areas.';
  }

  @override
  String get practiceSave => 'Save';

  @override
  String get practiceSaved => 'Professional information saved.';

  @override
  String get practiceSaveError => 'Could not save, please try again.';

  @override
  String get practiceExperienceTitle => 'Education & work';

  @override
  String get practiceExperienceSubtitle =>
      'Your education and work history, shown on your profile.';

  @override
  String get practiceExperienceEmpty => 'Nothing added yet.';

  @override
  String get practiceExperienceAdd => 'Add';

  @override
  String get practiceExperienceAddTitle => 'Add education/work';

  @override
  String get practiceExperienceEditTitle => 'Edit education/work';

  @override
  String get practiceExperienceEdit => 'Edit';

  @override
  String get practiceExperienceDelete => 'Delete';

  @override
  String get practiceExperienceFormHint =>
      'Leave the end date empty if it\'s ongoing.';

  @override
  String get practiceExperienceEducation => 'Education';

  @override
  String get practiceExperienceWork => 'Work';

  @override
  String get practiceExperienceDegree => 'Degree';

  @override
  String get practiceExperiencePosition => 'Position';

  @override
  String get practiceExperienceSchool => 'School';

  @override
  String get practiceExperienceOrganization => 'Organization';

  @override
  String get practiceExperienceFrom => 'From';

  @override
  String get practiceExperienceTo => 'To';

  @override
  String get practiceExperienceToHint => 'Leave empty if ongoing';

  @override
  String get practiceExperienceRequired =>
      'Please fill in both the title and the organization.';

  @override
  String get practiceExperienceDateRange =>
      'The end date must be after the start date.';

  @override
  String get practiceExperienceSave => 'Save';

  @override
  String get practiceExperienceSaveError => 'Could not save, please try again.';

  @override
  String get practiceExperienceDeleteTitle => 'Delete this entry?';

  @override
  String practiceExperienceDeleteBody(String title, String organization) {
    return '$title — $organization';
  }

  @override
  String get practiceExperienceDeleteError =>
      'Could not delete, please try again.';

  @override
  String get practiceExperienceAddress => 'Workplace address';

  @override
  String get practiceExperienceAddressHint =>
      'Street address, ward, district, province/city';

  @override
  String get practiceExperienceAddressRequiredHint =>
      'Required for where you work now. An administrator checks it and may contact you to confirm it.';

  @override
  String get practiceExperienceAddressOptionalHint =>
      'Optional for a past workplace.';

  @override
  String get practiceExperienceAddressRequired =>
      'Please enter the address of your current workplace.';

  @override
  String get practiceExperienceLocked =>
      'Your education and work history are approved. To add, edit or remove an entry, send a request from the profile update section below.';

  @override
  String get practiceDocumentsTitle => 'Credential documents';

  @override
  String get practiceDocumentsSubtitle =>
      'Only you and administrators can see these documents.';

  @override
  String get practiceDocumentsLocked =>
      'Documents can only be changed while your profile is a draft or rejected.';

  @override
  String get practiceDocumentRequired => 'Required';

  @override
  String get practiceDocumentLicense => 'Practising certificate';

  @override
  String get practiceDocumentBarCard => 'Bar card';

  @override
  String get practiceDocumentIdCard => 'ID card';

  @override
  String get practiceDocumentDegree => 'Degree';

  @override
  String get practiceDocumentOther => 'Other document';

  @override
  String get practiceDocumentUpload => 'Upload';

  @override
  String practiceDocumentUploadTitle(String type) {
    return 'Upload: $type';
  }

  @override
  String get practiceDocumentPickFile => 'Choose a PDF or image';

  @override
  String get practiceDocumentTakePhoto => 'Take a photo';

  @override
  String get practiceDocumentFormatHint =>
      'PDF, JPEG, PNG or WEBP, up to 10MB each.';

  @override
  String get practiceDocumentTypeNotAllowed =>
      'Only PDF, JPEG, PNG or WEBP files are accepted.';

  @override
  String get practiceDocumentTooLarge => 'The file must not exceed 10MB.';

  @override
  String get practiceDocumentEmpty =>
      'The file is empty, please choose another one.';

  @override
  String get practiceDocumentUploadError =>
      'Could not upload the file, please try again.';

  @override
  String practiceDocumentUploaded(String name) {
    return '$name uploaded.';
  }

  @override
  String get practiceDocumentView => 'View';

  @override
  String get practiceDocumentViewError =>
      'Could not open the file, please try again.';

  @override
  String get practiceDocumentDelete => 'Delete';

  @override
  String get practiceDocumentDeleteTitle => 'Delete this document?';

  @override
  String get practiceDocumentDeleteError =>
      'Could not delete the document, please try again.';

  @override
  String practiceDocumentMeta(String size, String date) {
    return '$size · $date';
  }

  @override
  String get practiceDocumentPreviousTitle => 'Replaced documents';

  @override
  String get practiceDocumentPreviousHint =>
      'Kept for reference; no longer part of the profile.';

  @override
  String practiceDocumentReplacedOn(String name, String date) {
    return '$name · replaced on $date';
  }

  @override
  String get credentialUpdateTitle => 'Profile update';

  @override
  String get credentialUpdateSubtitle =>
      'Every change to an approved profile (introduction, experience, practice areas, certificate, bar association, education, work, documents) goes through a request. Your current profile stays as is until an administrator approves.';

  @override
  String get credentialUpdateBioChanged =>
      'The introduction differs from the one shown now.';

  @override
  String get credentialUpdateStart => 'Start an update request';

  @override
  String get credentialUpdateActionError =>
      'Something went wrong, please try again.';

  @override
  String credentialUpdateLastRejected(String reason) {
    return 'Your latest update request was rejected: $reason';
  }

  @override
  String credentialUpdateLastApproved(String time) {
    return 'Your latest update request was approved on $time';
  }

  @override
  String credentialUpdatePending(String time) {
    return 'Waiting for an administrator to review. Submitted $time';
  }

  @override
  String credentialUpdateCurrentValue(String value) {
    return 'Current: $value';
  }

  @override
  String get credentialUpdateCurrent => 'Current';

  @override
  String get credentialUpdateProposed => 'Proposed';

  @override
  String get credentialUpdateBefore => 'Before';

  @override
  String get credentialUpdateAfter => 'After';

  @override
  String get credentialUpdateUnchanged => 'Unchanged';

  @override
  String get credentialUpdateSaveFields => 'Save changes';

  @override
  String get credentialUpdateCurrentDocuments => 'Documents in effect';

  @override
  String get credentialUpdateReplaceHint =>
      'Tick the documents to replace. Once approved, they are kept as old versions.';

  @override
  String get credentialUpdateReplace => 'Replace';

  @override
  String get credentialUpdateNewDocuments => 'New documents';

  @override
  String get credentialUpdateNoNewDocuments => 'No new documents.';

  @override
  String get credentialUpdateReplacedDocuments => 'Documents replaced';

  @override
  String get credentialUpdateNoReplacedDocuments => 'No documents replaced.';

  @override
  String get credentialUpdateNewBadge => 'New';

  @override
  String get credentialUpdateOldBadge => 'Old version · kept';

  @override
  String get credentialUpdateDocumentType => 'Document type';

  @override
  String get credentialUpdateUploadNew => 'Upload a new document';

  @override
  String credentialUpdateWouldMiss(String items) {
    return 'After this update the profile would miss: $items';
  }

  @override
  String get credentialUpdateSubmit => 'Submit update';

  @override
  String get credentialUpdateCancel => 'Cancel request';

  @override
  String get credentialUpdateCancelTitle => 'Cancel this update request?';

  @override
  String get credentialUpdateCancelBody =>
      'The new documents in it are deleted. Your current profile doesn\'t change.';

  @override
  String get credentialUpdateCurrentExperiences => 'Education & work shown now';

  @override
  String get credentialUpdateExperienceHint =>
      'Tap Edit to propose a new version (the old entry is removed once the request is approved), or tick Remove to drop an entry. Attach your degree or other proof in the new documents below.';

  @override
  String get credentialUpdateRemove => 'Remove';

  @override
  String get credentialUpdateAddExperience => 'Add education/work';

  @override
  String get credentialUpdateEditExperienceTitle => 'Propose a new version';

  @override
  String get credentialUpdateExperienceFormHint =>
      'This entry shows on your profile only after an administrator approves the request. Leave the end date empty if you still study/work there.';

  @override
  String get credentialUpdateNewExperiences => 'New education & work';

  @override
  String get credentialUpdateNoNewExperiences => 'No entries added.';

  @override
  String get credentialUpdateRemovedExperiences => 'Education & work removed';

  @override
  String get credentialUpdateRemovedBadge =>
      'Removed from profile · still kept';

  @override
  String get credentialUpdateNoRemovedExperiences => 'No entries removed.';

  @override
  String get lawyerPreviewBanner =>
      'You\'re viewing your page the way clients see it';

  @override
  String get lawyerPreviewNotListed =>
      'Your profile isn\'t approved yet, so clients can\'t see this page. This is a preview.';

  @override
  String get lawyerPreviewBookingNotice =>
      'Preview: clients pick a service and a time and send their request here.';

  @override
  String get lawyerPreviewLoadError => 'Could not load the preview.';

  @override
  String get lawyerEarningsLoadError =>
      'Couldn\'t load your earnings. Please try again.';

  @override
  String get lawyerEarningsAvailableHint =>
      'Past the dispute window; yours to withdraw any time.';

  @override
  String get lawyerEarningsPendingHint =>
      'Earnings still inside the client\'s dispute window.';

  @override
  String get lawyerEarningsTotalEarned => 'Earned in total';

  @override
  String lawyerEarningsTotalEarnedHint(int count) {
    return 'From $count completed consultation(s)';
  }

  @override
  String get lawyerEarningsTotalFee => 'Platform fee paid';

  @override
  String get lawyerEarningsTotalFeeHint =>
      'Already taken out of the consultations above';

  @override
  String get lawyerEarningsEmpty => 'No consultations here yet.';

  @override
  String get lawyerEarningsTabAll => 'All';

  @override
  String get lawyerEarningsTabSettled => 'Received';

  @override
  String get lawyerEarningsTabReleased => 'Waiting';

  @override
  String get lawyerEarningsTabHeld => 'Held';

  @override
  String get lawyerEarningsTabDisputed => 'Partly refunded';

  @override
  String get lawyerEarningsStateHeld => 'Held';

  @override
  String get lawyerEarningsStateReleased => 'Dispute window running';

  @override
  String get lawyerEarningsStateSettled => 'In your wallet';

  @override
  String get lawyerEarningsStateRefunded => 'Refunded to the client';

  @override
  String get lawyerEarningsStatePartiallyRefunded => 'Partly refunded';

  @override
  String lawyerEarningsSettleOn(String date) {
    return 'Arrives $date';
  }

  @override
  String lawyerEarningsBreakdown(String price, String fee) {
    return 'Price $price · fee $fee';
  }

  @override
  String get lawyerAssistantName => 'LegalMateVN AI';

  @override
  String get lawyerAssistantSubtitle => 'AI assistant for lawyers';

  @override
  String get lawyerAssistantOpen => 'Ask the AI assistant';

  @override
  String lawyerAssistantGreeting(String name) {
    return 'Hi $name 👋';
  }

  @override
  String get lawyerAssistantWelcome =>
      'Ask about your consultations, clients and earnings, or ask a legal question.';

  @override
  String get lawyerAssistantQSchedule => 'What consultations do I have today?';

  @override
  String get lawyerAssistantQEarnings =>
      'How do this month\'s earnings compare with last month?';

  @override
  String get lawyerAssistantQPending => 'Is anything waiting for me?';

  @override
  String get lawyerAssistantQClients => 'Which clients come back the most?';

  @override
  String get answerSeeDetails => 'See details';

  @override
  String get answerPdfFallback =>
      'The answer can\'t be shown in the app right now. You can still save or share the Word file to open it in another app.';

  @override
  String get legalTermsOfUse => 'Terms of Use';

  @override
  String get legalPrivacyPolicy => 'Privacy Policy';

  @override
  String get legalLawyerTerms => 'Rules for Lawyers';

  @override
  String get legalSectionTitle => 'Terms & policies';

  @override
  String get legalSectionHint => 'Terms of use, privacy policy';

  @override
  String get legalAgreePrefix => 'I have read and agree to the';

  @override
  String get legalAnd => 'and the';

  @override
  String get legalRequired => 'You need to agree to the terms to sign up.';

  @override
  String legalAcceptedOn(String version, String date) {
    return 'You agreed to version $version on $date.';
  }

  @override
  String get legalLoadError =>
      'The document could not be loaded. Please try again.';

  @override
  String get legalNotFound => 'This document does not exist.';

  @override
  String get invoiceSectionTitle => 'Invoices';

  @override
  String get invoiceSectionHint =>
      'The VAT invoice for this consultation. Its PDF was also sent to your email.';

  @override
  String invoiceNumber(String series, String number) {
    return 'Series $series · No. $number';
  }

  @override
  String invoiceIssuedOn(String date) {
    return 'Issued $date';
  }

  @override
  String get invoiceStatusIssued => 'Issued';

  @override
  String get invoiceStatusCancelled => 'Cancelled';

  @override
  String get invoiceStatusReplaced => 'Replaced';

  @override
  String get invoiceDownload => 'Save or share the PDF';

  @override
  String get invoiceLoadError =>
      'The invoice could not be loaded. Please try again.';

  @override
  String get guideTitle => 'User guide';

  @override
  String get guideMenuHint => 'LegalMateVN step by step, with pictures';

  @override
  String get guideSubtitle =>
      'LegalMateVN step by step, with screenshots. The numbered red boxes show where to tap.';

  @override
  String get guideForClients => 'For clients';

  @override
  String get guideForLawyers => 'For lawyers';

  @override
  String get guideNext => 'Next';

  @override
  String get guideNotFound => 'This guide does not exist.';

  @override
  String get guideStillStuck =>
      'Still unsure? Ask the AI assistant in the app.';

  @override
  String guideImageLabel(int step, String title) {
    return 'Screenshot of step $step: $title';
  }

  @override
  String get authOr => 'or';

  @override
  String get continueWithGoogle => 'Continue with Google';

  @override
  String get googleTermsPrefix => 'By continuing with Google you agree to the';

  @override
  String get googleSignInFailed =>
      'Signing in with Google failed, please try again.';

  @override
  String get googleLawyerUsePassword =>
      'Lawyer accounts sign in with email and password.';

  @override
  String get googleSectionTitle => 'Sign in with Google';

  @override
  String get googleLinked => 'Linked';

  @override
  String get googleNotLinked => 'Not linked';

  @override
  String get googleNotLinkedBody =>
      'To link it, sign out, then press \"Continue with Google\" on the sign-in screen with the Google account of this email. Your password is asked once to confirm.';

  @override
  String get googleUnlink => 'Unlink Google';

  @override
  String get googleUnlinkConfirmBody =>
      'Afterwards you can only sign in with your email and password. To use Google again, press \"Continue with Google\" on the sign-in screen and enter your password to link it again.';

  @override
  String get googleUnlinkConfirm => 'Unlink';

  @override
  String get googleUnlinkNeedsPassword =>
      'Set a password before unlinking Google, or you could no longer sign in.';

  @override
  String get setPassword => 'Set a password';

  @override
  String get setPasswordHint => 'Signs in with Google, no password yet';

  @override
  String setPasswordBody(String email) {
    return 'We will email a link to set a password to $email. Then you can sign in with either the password or Google.';
  }

  @override
  String get setPasswordSend => 'Send email';

  @override
  String get deleteCodeLabel => 'Code from your email';

  @override
  String get deleteCodeHint =>
      'An account that signs in with Google has no password: press Send code, then type the 6-digit code from the email.';

  @override
  String deleteCodeSent(String email) {
    return 'A code was sent to $email. It works for 10 minutes.';
  }

  @override
  String get deleteSendCode => 'Send code';

  @override
  String get deleteResendCode => 'Send again';

  @override
  String get deleteCodeRequired => 'Please enter the 6-digit code.';

  @override
  String get dialogClose => 'Close';

  @override
  String newLawyerFeeCardTitle(String percent) {
    return 'New-member offer: the platform fee is only $percent%';
  }

  @override
  String newLawyerFeeCardBody(String percent, String endsAt, String standard) {
    return 'Clients who hire you before $endsAt are charged a $percent% fee, even if the consultation takes place later. After that the fee is $standard%.';
  }

  @override
  String newLawyerFeeDays(int n) {
    return '${n}d';
  }

  @override
  String newLawyerFeeYouReceive(String amount, String keep) {
    return 'You receive $amount ($keep)';
  }

  @override
  String newLawyerFeeYouReceivePromo(
    String amount,
    String keep,
    String endsAt,
    String after,
    String afterKeep,
  ) {
    return 'You receive $amount ($keep) until $endsAt, then $after ($afterKeep)';
  }

  @override
  String newLawyerFeeLabel(String percent) {
    return '$percent% fee';
  }

  @override
  String newLawyerFeePromoLabel(String percent) {
    return '$percent% fee · new-member offer';
  }

  @override
  String get voucherWalletTitle => 'My vouchers';

  @override
  String get voucherWalletSubtitle =>
      'Discounts for hiring a lawyer. LegalMateVN pays the discount; the lawyer still gets the full amount. Pick a voucher when you confirm a booking.';

  @override
  String get voucherCodeLabel => 'Have a voucher code?';

  @override
  String get voucherCodeHint => 'Enter a code, e.g. LEGAL50K';

  @override
  String get voucherSaveCode => 'Save code';

  @override
  String voucherAdded(String name) {
    return '“$name” was added to your vouchers.';
  }

  @override
  String get voucherAddError => 'Could not add the voucher.';

  @override
  String get voucherTabAvailable => 'Usable';

  @override
  String get voucherTabUsed => 'Used';

  @override
  String get voucherTabExpired => 'Expired';

  @override
  String get voucherEmptyAvailable =>
      'No usable vouchers yet. Got a code? Enter it above.';

  @override
  String get voucherEmptyUsed => 'You have not used a voucher yet.';

  @override
  String get voucherEmptyExpired => 'No expired vouchers.';

  @override
  String get voucherLoadError => 'Could not load your vouchers.';

  @override
  String get voucherDiscountWord => 'Save';

  @override
  String voucherMaxDiscount(String amount) {
    return 'Up to $amount off';
  }

  @override
  String voucherMinPrice(String amount) {
    return 'Services from $amount';
  }

  @override
  String get voucherAppliesScheduled => 'Scheduled';

  @override
  String get voucherAppliesInstant => 'Instant';

  @override
  String get voucherFirstBooking => 'First booking';

  @override
  String voucherExpiresAt(String date) {
    return 'Use by $date';
  }

  @override
  String voucherStartsAt(String date) {
    return 'Usable from $date';
  }

  @override
  String voucherUsedAt(String date) {
    return 'Used on $date';
  }

  @override
  String voucherExpiredAt(String date) {
    return 'Expired on $date';
  }

  @override
  String get voucherSourceGranted => 'A gift from LegalMateVN';

  @override
  String voucherSourceCode(String code) {
    return 'Saved with code $code';
  }

  @override
  String get bookingVoucherTitle => 'Voucher';

  @override
  String get bookingVoucherNone => 'No voucher';

  @override
  String get bookingVoucherEmpty => 'You have no usable voucher.';

  @override
  String get bookingVoucherLoadError =>
      'Could not load your vouchers. You can still book without one.';

  @override
  String get bookingVoucherBest => 'Best deal';

  @override
  String get bookingVoucherAdd => 'Add';

  @override
  String get bookingVoucherOver => 'The offer has ended or run out';

  @override
  String get bookingVoucherMode => 'Not for this kind of consultation';

  @override
  String get bookingVoucherFirstOnly => 'First booking only';

  @override
  String bookingVoucherMinPrice(String amount) {
    return 'For services from $amount';
  }

  @override
  String get bookingVoucherToPay => 'To pay';

  @override
  String get voucherServicePrice => 'Service price';

  @override
  String get voucherDiscount => 'Discount (voucher)';

  @override
  String voucherDiscountNamed(String name) {
    return 'Discount (voucher $name)';
  }

  @override
  String feePromotionLabel(String percent, String name) {
    return '$percent% fee · $name';
  }

  @override
  String feePromotionYouReceive(
    String amount,
    String keep,
    String name,
    String endsAt,
    String after,
    String afterKeep,
  ) {
    return 'You receive $amount ($keep) under “$name” until $endsAt, then $after ($afterKeep)';
  }

  @override
  String feePromotionYouReceiveLimited(
    String amount,
    String keep,
    String name,
    String endsAt,
    int remaining,
    String after,
    String afterKeep,
  ) {
    return 'You receive $amount ($keep) under “$name” until $endsAt ($remaining consultations left), then $after ($afterKeep)';
  }

  @override
  String feePromotionCardTitle(String name, String percent) {
    return '“$name”: the platform fee is only $percent%';
  }

  @override
  String feePromotionCardBody(String percent, String endsAt, String standard) {
    return 'Clients who hire you before $endsAt are charged a $percent% fee, even if the consultation takes place later. After that the fee is $standard%.';
  }

  @override
  String feePromotionCardLimit(int max, int remaining) {
    return 'For up to $max of your consultations; $remaining left.';
  }

  @override
  String get zzBlockHoangEnd => '';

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
  String reviewsSeeAll(int count) {
    return 'See all reviews ($count)';
  }

  @override
  String reviewsCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count reviews',
      one: '1 review',
    );
    return '$_temp0';
  }

  @override
  String get reviewsPageTitle => 'Reviews';

  @override
  String reviewsSatisfied(int percent) {
    return '$percent% of clients satisfied (4–5 stars)';
  }

  @override
  String get reviewsFilterAll => 'All';

  @override
  String get reviewsFilterWithComment => 'With a comment';

  @override
  String get reviewsFilterStars => 'Stars';

  @override
  String get reviewsStarsTitle => 'Filter by stars';

  @override
  String reviewsStarOption(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count stars',
      one: '1 star',
    );
    return '$_temp0';
  }

  @override
  String get reviewsSortNewest => 'Newest';

  @override
  String get reviewsSortHighest => 'Highest';

  @override
  String get reviewsSortLowest => 'Lowest';

  @override
  String get reviewsSearchHint => 'Search the clients\' comments';

  @override
  String get reviewsNoMatchTitle => 'No matching reviews';

  @override
  String get reviewsNoMatchBody => 'Try fewer filters or other words.';

  @override
  String reviewsService(String name) {
    return 'Service: $name';
  }

  @override
  String get reviewsReadMore => 'Read more';

  @override
  String get reviewsReadLess => 'Show less';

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
  String get answering => 'Answering...';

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
  String get authHello => 'says hello!';

  @override
  String get sessionEndedTitle => 'You were signed out';

  @override
  String get sessionEndedSignIn => 'Sign in again';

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
  String get homeBannerAiTitle => 'Ask AI about the law\nWith clear sources';

  @override
  String get homeBannerAiBody =>
      'The AI assistant answers 24/7 and cites the exact article so you can check it.';

  @override
  String get homeBannerLawyersTitle => 'Trusted lawyers\nReady to help';

  @override
  String get homeBannerLegalBody =>
      'Ask the AI about the law, or pick the right lawyer to advise you.';

  @override
  String get homeBannerLawyersBody =>
      'Verified lawyers with real reviews from clients.';

  @override
  String get homeBannerCallTitle => 'Advice over video\nPrivate and secure';

  @override
  String get homeBannerBookTitle => 'Book a meeting\nOn your schedule';

  @override
  String get homeBannerBookBody =>
      'Pick a free slot with a lawyer, get reminders and a confirmation in the app.';

  @override
  String get homeBannerCallBody =>
      'Book, chat and video call inside the app, and pay from your wallet.';

  @override
  String get homeBannerFindLawyer => 'Find a lawyer';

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

  @override
  String get attach => 'Attach';

  @override
  String get attachFile => 'Attach file';

  @override
  String get attachFileHint => 'PDF, Word (.docx), TXT, up to 10 MB';

  @override
  String get attachImage => 'Attach image';

  @override
  String get attachImageHint => 'JPG, PNG, WEBP, GIF, up to 10 MB';

  @override
  String get takePhoto => 'Take a photo';

  @override
  String attachmentLimitHit(int max) {
    return 'You can attach at most $max files per message.';
  }

  @override
  String get attachmentOpenError => 'Couldn\'t open this attachment.';

  @override
  String get attachmentPickError =>
      'Couldn\'t get the file. Allow access and try again.';

  @override
  String get attachmentReady => 'Ready';

  @override
  String get attachmentUploadError => 'Upload failed';

  @override
  String get attachmentUploading => 'Uploading...';

  @override
  String get removeAttachment => 'Remove attachment';

  @override
  String get chatTitle => 'Conversation name';

  @override
  String get copy => 'Copy';

  @override
  String get exportDownload => 'Save / share as Word';

  @override
  String get exportView => 'View as Word';

  @override
  String get exportError => 'Couldn\'t make the Word file. Please try again.';

  @override
  String get exportExcel => 'Save / share as Excel';

  @override
  String get exportExcelError =>
      'Could not create the Excel file. Please try again.';

  @override
  String get moreOptions => 'More options';

  @override
  String get feedbackGood => 'Good answer';

  @override
  String get feedbackBad => 'Bad answer';

  @override
  String get feedbackReasonTitle => 'What was wrong with this answer?';

  @override
  String get feedbackReasonDescription =>
      'Optional. It helps the assistant answer better.';

  @override
  String get feedbackReasonWrong => 'Incorrect';

  @override
  String get feedbackReasonOutdated => 'Outdated law';

  @override
  String get feedbackReasonIncomplete => 'Incomplete';

  @override
  String get feedbackReasonOffTopic => 'Didn\'t answer my question';

  @override
  String get feedbackReasonHardToRead => 'Hard to understand';

  @override
  String get feedbackReasonOther => 'Other';

  @override
  String get feedbackReasonPlaceholder => 'Add details (optional)';

  @override
  String get feedbackSkip => 'Skip';

  @override
  String get feedbackSend => 'Send';

  @override
  String get feedbackError => 'Couldn\'t save your rating. Please try again.';

  @override
  String get noChatResults => 'No conversations found.';

  @override
  String get openSourceDocument => 'Open the source document';

  @override
  String get webSource => 'Web source';

  @override
  String get openWebSource => 'Open the original page';

  @override
  String get webSourceNote =>
      'This comes from a web search, not from LegalMateVN\'s legal document database. Check that the document is still in force before relying on it.';

  @override
  String get sourceDocument => 'Source document';

  @override
  String get pin => 'Pin';

  @override
  String get unpin => 'Unpin';

  @override
  String get rename => 'Rename';

  @override
  String get save => 'Save';

  @override
  String get searchChats => 'Search conversations...';

  @override
  String get sessionsHint =>
      'Hold and drag to reorder. Tap ⋯ to rename, pin or delete.';

  @override
  String get thinkingLevel => 'Thinking level';

  @override
  String get thinkingLevelMostUsed => 'Trusted by most users';

  @override
  String get voiceStart => 'Voice input';

  @override
  String get voiceStop => 'Stop recording';

  @override
  String get voiceListening => 'Listening...';

  @override
  String get voiceUnavailable =>
      'Speech recognition isn\'t available on this phone.';

  @override
  String get voicePermissionDenied =>
      'Microphone access denied. Allow it for LegalMateVN and try again.';

  @override
  String get voiceError => 'Couldn\'t recognize speech. Please try again.';

  @override
  String get accountInfo => 'Account';

  @override
  String get accountStatus => 'Status';

  @override
  String get accountCreatedAt => 'Account created on';

  @override
  String get statusActive => 'Active';

  @override
  String get statusLocked => 'Locked';

  @override
  String get appearance => 'Appearance';

  @override
  String get language => 'Language';

  @override
  String get followPhone => 'Phone default';

  @override
  String get themeLight => 'Light';

  @override
  String get themeDark => 'Dark';

  @override
  String get avatarHint => 'JPEG, PNG or WEBP, up to 3 MB';

  @override
  String get avatarInvalidType => 'Only JPEG, PNG, or WEBP images are allowed.';

  @override
  String get avatarTooLarge => 'Avatar must be at most 3MB.';

  @override
  String get changeAvatar => 'Change avatar';

  @override
  String get viewPhoto => 'View photo';

  @override
  String get removeAvatar => 'Remove avatar';

  @override
  String get chooseFromGallery => 'Choose from gallery';

  @override
  String get saveChanges => 'Save changes';

  @override
  String get profileSaved => 'Information updated successfully.';

  @override
  String get changePasswordHeading => 'Set a new password';

  @override
  String get changePasswordHint => 'Your other devices will be signed out.';

  @override
  String get currentPassword => 'Current password';

  @override
  String get newPassword => 'New password';

  @override
  String get passwordChanged => 'Password changed successfully.';

  @override
  String get done => 'Done';

  @override
  String get deleteAccount => 'Delete account';

  @override
  String get deleteAccountHeading => 'Delete your account?';

  @override
  String deleteAccountWarning(int days) {
    return 'Your account is locked right away and permanently deleted after $days days, along with your chat history and lawyer profile (if any). Until then, only an administrator can restore it.';
  }

  @override
  String get deleteAccountConfirmTitle => 'Delete your account?';

  @override
  String get deleteAccountConfirmBody => 'You will be signed out right after.';

  @override
  String get deleteAccountError => 'Unable to delete the account.';

  @override
  String get deleteReasonLabel => 'Why are you deleting your account?';

  @override
  String get deleteReasonRequired =>
      'Please choose why you are deleting your account.';

  @override
  String get deleteNoteLabel => 'Other reason';

  @override
  String get deleteNotePlaceholder => 'Tell us your reason...';

  @override
  String get deleteNoteRequired => 'Please describe your other reason.';

  @override
  String get deletePasswordHint => 'Enter your password to confirm';

  @override
  String get reasonNoLongerNeeded => 'I no longer need it';

  @override
  String get reasonFoundAlternative => 'I use another service';

  @override
  String get reasonPoorExperience => 'Poor experience';

  @override
  String get reasonPrivacyConcern => 'Privacy concerns';

  @override
  String get reasonOther => 'Other reason';

  @override
  String get blockerWalletBalance => 'The wallet still holds money.';

  @override
  String get blockerPendingWithdrawal =>
      'A withdrawal is still waiting for review.';

  @override
  String get blockerActiveConsultation =>
      'A consultation has not finished yet.';

  @override
  String get markAllRead => 'Mark all as read';

  @override
  String get notificationsEmpty => 'No notifications yet';

  @override
  String get settingsHint => 'Language, light/dark look';

  @override
  String get walletTitle => 'My wallet';

  @override
  String get walletTopupTitle => 'Top up';

  @override
  String get topupResultTitle => 'Top-up result';

  @override
  String get withdrawTitle => 'Withdraw';

  @override
  String get bankAccountsTitle => 'Bank accounts';

  @override
  String get callTitle => 'Call';

  @override
  String get walletAvailable => 'Available balance';

  @override
  String get walletAvailableHint =>
      'Used to pay for consultations and to withdraw to your bank account.';

  @override
  String get walletPending => 'Pending settlement';

  @override
  String get walletPendingHint =>
      'Earnings from completed consultations; they become available once the dispute window ends.';

  @override
  String get walletPendingBadge => 'Pending';

  @override
  String get walletHistoryTitle => 'Transaction history';

  @override
  String get walletEmpty => 'No transactions yet';

  @override
  String get walletLoadError => 'Unable to load your wallet.';

  @override
  String walletBalanceAfter(String amount) {
    return 'Balance: $amount';
  }

  @override
  String walletPendingAfter(String amount) {
    return 'Pending: $amount';
  }

  @override
  String get walletTypeTopup => 'Top-up';

  @override
  String get walletTypeConsultationHold => 'Consultation payment';

  @override
  String get walletTypeConsultationRefund => 'Consultation refund';

  @override
  String get walletTypeConsultationRelease => 'Consultation earning';

  @override
  String get walletTypePlatformFee => 'Platform fee';

  @override
  String get walletTypeEarningSettle => 'Earning settled';

  @override
  String get walletTypeWithdrawalHold => 'Withdrawal request';

  @override
  String get walletTypeWithdrawalRefund => 'Withdrawal refund';

  @override
  String get walletTypeWithdrawalPayout => 'Withdrawal paid out';

  @override
  String get walletTypeAccountDeletionRefund =>
      'Balance written out on deletion';

  @override
  String get walletTypeAdjustment => 'Adjusted by LegalMateVN';

  @override
  String get walletTypeOther => 'Other transaction';

  @override
  String get walletTopupCta => 'Top up';

  @override
  String get walletWithdrawCta => 'Withdraw';

  @override
  String get topupHeading => 'Top up your wallet';

  @override
  String get topupSubtitle =>
      'Pick how to pay and how much; the money reaches your wallet as soon as the payment succeeds.';

  @override
  String get topupMethodLabel => 'Method';

  @override
  String get topupProviderPayos => 'Bank transfer (PayOS)';

  @override
  String get topupProviderMomo => 'MoMo';

  @override
  String get topupPayosHint => 'Scan the VietQR code with any banking app.';

  @override
  String get topupMomoHint => 'MoMo wallet, domestic ATM card or Visa/Master.';

  @override
  String get topupProviderOff => 'Not configured on this server.';

  @override
  String get topupSandboxBadge => 'Test';

  @override
  String get topupSandboxHint =>
      'MoMo\'s test environment, no real money is charged. Choose “Thanh toán bằng thẻ ATM” and use the test card: 9704 0000 0000 0018, NGUYEN VAN A, issue date 03/07, OTP: OTP.';

  @override
  String get topupAmountLabel => 'Amount';

  @override
  String topupAmountRange(String min, String max) {
    return 'From $min to $max.';
  }

  @override
  String get topupSubmit => 'Continue to payment';

  @override
  String get topupCreateError =>
      'Could not create the payment, please try again.';

  @override
  String get topupLoadError => 'Unable to load top-up information.';

  @override
  String get topupRecentTitle => 'Recent top-ups';

  @override
  String get topupStatusPending => 'Awaiting payment';

  @override
  String get topupStatusPaid => 'Succeeded';

  @override
  String get topupStatusCancelled => 'Cancelled';

  @override
  String get topupStatusExpired => 'Expired';

  @override
  String get topupStatusFailed => 'Failed';

  @override
  String get topupPaidTitle => 'Top-up successful';

  @override
  String get topupPaidHint =>
      'The amount has been added to your available balance.';

  @override
  String get topupPendingTitle => 'Confirming your payment';

  @override
  String get topupPendingHint => 'Please wait a moment.';

  @override
  String get topupPendingSlowHint =>
      'No confirmation yet. If you have paid, your wallet is credited as soon as the gateway confirms it.';

  @override
  String get topupReopenCheckout => 'Reopen the payment page';

  @override
  String get topupCancelOrder => 'Cancel top-up';

  @override
  String get topupKeepOrder => 'Keep it';

  @override
  String get topupCancelDialogTitle => 'Cancel this top-up?';

  @override
  String get topupCancelDialogDesc =>
      'The order will be marked as cancelled. If you already finished paying on the gateway\'s page, the money is still added to your wallet.';

  @override
  String get topupCancelError =>
      'Could not cancel the top-up, please try again.';

  @override
  String topupPendingBanner(String amount, String provider) {
    return 'You have a $amount top-up via $provider that hasn\'t been paid yet.';
  }

  @override
  String get topupAttemptFailedTitle => 'The payment didn\'t go through';

  @override
  String get topupAttemptFailedHint =>
      'The gateway declined this attempt, so your wallet is unchanged. You can try again with another card or account on the same payment page.';

  @override
  String get topupRefresh => 'Check again';

  @override
  String get topupCancelledTitle => 'The payment was cancelled';

  @override
  String get topupExpiredTitle => 'The payment expired';

  @override
  String get topupFailedTitle => 'The payment did not go through';

  @override
  String get topupNotChargedHint =>
      'Your wallet is unchanged. If your account was charged, contact support with the order code below.';

  @override
  String get topupTryAgain => 'Top up again';

  @override
  String get topupOrderCode => 'Order code';

  @override
  String get topupCreatedAt => 'Created';

  @override
  String get topupLawyerOnly =>
      'A lawyer\'s wallet fills from consultation earnings; it can\'t be topped up.';

  @override
  String get withdrawSubtitle =>
      'The money reaches your bank account once an admin has reviewed the request.';

  @override
  String get withdrawAvailable => 'Available';

  @override
  String get withdrawRemainingToday => 'Left today';

  @override
  String get withdrawAmountLabel => 'Amount';

  @override
  String withdrawLimitsHint(String min, String daily) {
    return 'At least $min per request, at most $daily a day. No fee.';
  }

  @override
  String withdrawAmountMin(String min) {
    return 'The minimum is $min.';
  }

  @override
  String withdrawAmountMax(String max) {
    return 'You can withdraw at most $max right now.';
  }

  @override
  String get withdrawSubmit => 'Request withdrawal';

  @override
  String withdrawCreated(String amount) {
    return 'Requested $amount. It is held until an admin handles it.';
  }

  @override
  String get withdrawHistoryTitle => 'My withdrawals';

  @override
  String get withdrawEmpty => 'You have no withdrawal requests yet.';

  @override
  String get withdrawCancelButton => 'Cancel';

  @override
  String get withdrawCancelTitle => 'Cancel this withdrawal?';

  @override
  String get withdrawCancelDesc =>
      'The money goes straight back to your available balance.';

  @override
  String get withdrawKeep => 'Keep it';

  @override
  String get withdrawStatusPending => 'Waiting';

  @override
  String get withdrawStatusProcessing => 'Paying out';

  @override
  String get withdrawStatusPaid => 'Paid';

  @override
  String get withdrawStatusRejected => 'Refused';

  @override
  String get withdrawStatusCancelled => 'Cancelled';

  @override
  String get withdrawLoadError => 'Could not load your withdrawal details.';

  @override
  String get withdrawCreateError => 'Could not request the withdrawal.';

  @override
  String get withdrawCodeTitle => 'Confirm the withdrawal';

  @override
  String withdrawCodeSummary(String amount, String account) {
    return 'Withdraw $amount to $account.';
  }

  @override
  String withdrawCodeSentTo(String email, String time) {
    return 'A 6-digit code was sent to $email; it works until $time.';
  }

  @override
  String get withdrawCodeLabel => 'Confirmation code';

  @override
  String get withdrawCodeConfirm => 'Confirm withdrawal';

  @override
  String get withdrawCodeResend => 'Send the code again';

  @override
  String withdrawCodeResendIn(int seconds) {
    return 'Send again in ${seconds}s';
  }

  @override
  String get withdrawCodeSendError => 'Could not send the confirmation code.';

  @override
  String get withdrawCancelError => 'Could not cancel the withdrawal.';

  @override
  String get withdrawToAccount => 'Pay out to';

  @override
  String get withdrawChooseAccount => 'Choose where to be paid';

  @override
  String get withdrawChangeAccount => 'Change';

  @override
  String get withdrawManageAccounts => 'Manage bank accounts';

  @override
  String get withdrawBankAdd => 'Add account';

  @override
  String get withdrawBankAddTitle => 'Add a bank account';

  @override
  String get withdrawBankEditTitle => 'Edit bank account';

  @override
  String get withdrawBankNameHint =>
      'The holder\'s name has to match the bank\'s records, or the transfer bounces back.';

  @override
  String get withdrawBankLabel => 'Bank';

  @override
  String get withdrawBankPlaceholder => 'Choose a bank';

  @override
  String get withdrawBankNumberLabel => 'Account number';

  @override
  String get withdrawBankHolderLabel => 'Account holder';

  @override
  String get withdrawBankSave => 'Save account';

  @override
  String get withdrawBankSaved => 'Bank account saved.';

  @override
  String get withdrawBankDefault => 'Default';

  @override
  String get withdrawBankMakeDefault => 'Make default';

  @override
  String get withdrawBankEdit => 'Edit';

  @override
  String get withdrawBankRemove => 'Remove account';

  @override
  String get withdrawBankRemoveTitle => 'Remove this account?';

  @override
  String get withdrawBankRemoveDesc =>
      'Requests already made keep the details they were sent with.';

  @override
  String get withdrawBankEmpty => 'No bank account yet. Add one to withdraw.';

  @override
  String get withdrawBankSaveError => 'Could not save the bank account.';

  @override
  String get withdrawBankRemoveError => 'Could not remove the bank account.';

  @override
  String get withdrawBankRequired => 'Please choose a bank.';

  @override
  String get withdrawBankNumberInvalid =>
      'The account number has 6 to 32 digits.';

  @override
  String get withdrawBankHolderRequired => 'Please enter the holder\'s name.';

  @override
  String get chatSearchPeople => 'Search people…';

  @override
  String get chatInboxEmpty =>
      'No conversations yet. Messages open with a consultation.';

  @override
  String get chatNoSearchResults => 'No conversations found.';

  @override
  String get chatLoadError => 'Could not load the conversation.';

  @override
  String get chatNoMessagesYet => 'No messages yet';

  @override
  String chatYouSaid(String text) {
    return 'You: $text';
  }

  @override
  String get chatJustNow => 'just now';

  @override
  String chatMinutesAgo(int count) {
    return '$count min';
  }

  @override
  String chatHoursAgo(int count) {
    return '$count h';
  }

  @override
  String chatDaysAgo(int count) {
    return '$count d';
  }

  @override
  String get chatDeletedAccount => 'Deleted account';

  @override
  String get chatEmpty => 'No messages yet. Say hello.';

  @override
  String get chatPlaceholder => 'Type a message…';

  @override
  String get chatSendError => 'Could not send the message. Please try again.';

  @override
  String get chatNoActiveConsultation => 'No consultation in progress';

  @override
  String chatNotStartedYet(String service) {
    return '$service · not started yet, you can write ahead';
  }

  @override
  String chatBlockedNoConsultation(int minutes) {
    return 'You can only send messages while the consultation is in progress. The room opens $minutes minutes before the start.';
  }

  @override
  String get chatBlockedConsultationEnded =>
      'The consultation is over and its room has closed. The lawyer will send you the outcome.';

  @override
  String get chatBlockedConsultationEndedLawyer =>
      'The consultation is over and its room has closed. Send the outcome to complete it.';

  @override
  String get chatSendOutcome => 'Send the outcome';

  @override
  String chatRoomClosingIn(String time) {
    return 'The consultation time is up. The room closes in $time; after that, no more messages or calls.';
  }

  @override
  String get chatBlockedDeleted => 'You can no longer message this account.';

  @override
  String get chatBlockedInactive => 'This account is temporarily inactive.';

  @override
  String get chatFileTooLarge => 'A file can be at most 10 MB.';

  @override
  String chatTooManyFiles(int max) {
    return 'A message carries at most $max files.';
  }

  @override
  String get chatFileUnsupported =>
      'Only PDF and JPG, PNG, WEBP pictures can be sent.';

  @override
  String get chatAttachDocumentHint => 'PDF, up to 10 MB';

  @override
  String get chatFileOpenError => 'Could not open this file.';

  @override
  String get chatDetails => 'Conversation details';

  @override
  String get chatDetailsConsultation => 'Consultation';

  @override
  String chatDetailsFiles(int count) {
    return 'Files ($count)';
  }

  @override
  String get chatDetailsNoFiles => 'No files have been sent here yet.';

  @override
  String chatDetailsLinks(int count) {
    return 'Links ($count)';
  }

  @override
  String get chatDetailsNoLinks => 'No links have been shared yet.';

  @override
  String get chatDetailsNoConsultation =>
      'No consultation is running between you two right now.';

  @override
  String get chatOpenConsultation => 'Open the consultation';

  @override
  String get callStart => 'Voice call';

  @override
  String get callStartVideo => 'Video call';

  @override
  String get callCalling => 'Calling…';

  @override
  String callIncoming(String name) {
    return '$name is calling you';
  }

  @override
  String get callAnswer => 'Answer';

  @override
  String get callDecline => 'Decline';

  @override
  String get callHangUp => 'Hang up';

  @override
  String get callInCall => 'In a call';

  @override
  String get callConnecting => 'Connecting…';

  @override
  String get callMute => 'Mute';

  @override
  String get callUnmute => 'Unmute';

  @override
  String get callCameraOn => 'Camera on';

  @override
  String get callCameraOff => 'Camera off';

  @override
  String get callSpeakerOn => 'Speaker on';

  @override
  String get callSpeakerOff => 'Speaker off';

  @override
  String get callSwitchCamera => 'Flip camera';

  @override
  String get callCameraDenied =>
      'No access to the camera. Allow LegalMateVN to use it in the phone\'s Settings and try again.';

  @override
  String get callMicDenied =>
      'No access to the microphone. Allow LegalMateVN to use it in the phone\'s Settings and call again.';

  @override
  String get callFailed => 'The call could not connect. Please try again.';

  @override
  String get callUnavailable => 'Calling is not enabled';

  @override
  String get callNotInProgress =>
      'A call is only possible while the consultation is running.';

  @override
  String get callEnded => 'The call has ended.';

  @override
  String get callEndedRoomClosed =>
      'The consultation is over, so the call has stopped.';

  @override
  String get callBack => 'Back';

  @override
  String get callJoin => 'Join call';

  @override
  String get callLater => 'Later';

  @override
  String get callRetry => 'Try again';

  @override
  String get callChat => 'Messages';

  @override
  String get callOutputEarpiece => 'Earpiece';

  @override
  String get callOutputSpeaker => 'Speaker';

  @override
  String get callOutputHeadset => 'Headset';

  @override
  String get callOutputBluetooth => 'Bluetooth';

  @override
  String get callNoOtherOutput =>
      'No headset or Bluetooth speaker is connected. A video call plays on the speaker.';

  @override
  String callPartyJoined(String name) {
    return '$name joined the call';
  }

  @override
  String callPartyLeft(String name) {
    return '$name left the call';
  }

  @override
  String callPartyMuted(String name) {
    return '$name turned their microphone off';
  }

  @override
  String get callLinkWeak => 'Weak connection';

  @override
  String get callLinkReconnecting => 'Reconnecting…';

  @override
  String callTimeLeft(String time) {
    return '$time left in the consultation';
  }

  @override
  String callRoomClosingIn(String time) {
    return 'Time\'s up · the call ends in $time';
  }

  @override
  String get callOpenSettings => 'Open Settings';

  @override
  String get callYou => 'You';

  @override
  String get callMinimize => 'Minimise';

  @override
  String get chatCallOutgoing => 'Outgoing call';

  @override
  String get chatCallIncoming => 'Incoming call';

  @override
  String get chatCallMissed => 'Missed call';

  @override
  String get chatCallNoAnswer => 'No answer';

  @override
  String get chatCallDeclined => 'Call declined';

  @override
  String get chatCallDeclinedByYou => 'You declined the call';

  @override
  String callDurationMinutesSeconds(int minutes, int seconds) {
    return '$minutes min $seconds s';
  }

  @override
  String callDurationMinutes(int minutes) {
    return '$minutes min';
  }

  @override
  String callDurationSeconds(int seconds) {
    return '$seconds s';
  }

  @override
  String get pushChannelGeneral => 'General';

  @override
  String get pushChannelMessages => 'Messages';

  @override
  String get pushChannelUrgent => 'Instant consultation requests';

  @override
  String get pushChannelCalls => 'Incoming calls';

  @override
  String get resetPasswordTitle => 'Reset password';

  @override
  String get resetPasswordHeading => 'Create a new password';

  @override
  String get resetPasswordSubtitle => 'Enter a new password for your account.';

  @override
  String get resetPasswordSubmit => 'Reset password';

  @override
  String get resetPasswordInvalidLink =>
      'This reset link is invalid. Please request a new one from the forgot-password page.';

  @override
  String get resetPasswordFailed =>
      'Unable to reset the password. Please try again later.';

  @override
  String get resetPasswordDone =>
      'Password reset successfully. Redirecting to the login page...';

  @override
  String get emailConfirmedNotice => 'Your email is confirmed. Please sign in.';

  @override
  String get callBlockedNotACallService =>
      'This consultation was booked as chat only, without calls.';

  @override
  String get chatReply => 'Reply';

  @override
  String chatReplyingTo(String name) {
    return 'Replying to $name';
  }

  @override
  String get chatReplyingToSelf => 'Replying to yourself';

  @override
  String get chatCancelReply => 'Cancel reply';

  @override
  String get chatQuoteYou => 'You';

  @override
  String get chatQuoteAttachment => 'Attachment';

  @override
  String get chatQuoteVoice => 'Voice message';

  @override
  String get chatCopy => 'Copy';

  @override
  String get chatCopied => 'Copied';

  @override
  String get chatRecall => 'Unsend';

  @override
  String get chatRecallConfirm =>
      'Unsend this message? Both of you will only see \"This message was unsent\".';

  @override
  String get chatRecalled => 'This message was unsent';

  @override
  String get chatActionFailed => 'That didn\'t work. Please try again.';

  @override
  String get chatSeen => 'Seen';

  @override
  String get chatSent => 'Sent';

  @override
  String get chatToday => 'Today';

  @override
  String get chatYesterday => 'Yesterday';

  @override
  String get chatEmoji => 'Emoji';

  @override
  String get chatRecordVoice => 'Record a voice message';

  @override
  String get chatVoiceRecording => 'Recording';

  @override
  String get chatVoiceCancel => 'Discard recording';

  @override
  String get chatVoiceSend => 'Send voice message';

  @override
  String get chatVoicePlay => 'Play';

  @override
  String get chatVoicePause => 'Pause';

  @override
  String get chatVoiceDenied =>
      'Microphone access was denied. Allow the microphone for the app and try again.';

  @override
  String get chatVoiceFailed => 'Could not record. Please try again.';

  @override
  String get chatVoiceOptions => 'Voice message';

  @override
  String get chatVoiceModeRecording => 'Send a recording';

  @override
  String get chatVoiceModeText => 'Send as text';

  @override
  String get chatVoiceTapToRecord => 'Tap to record';

  @override
  String get chatVoiceTapToSpeak => 'Tap and speak, your words become text';

  @override
  String get chatVoiceTapToStop => 'Tap to stop';

  @override
  String withdrawRequestCode(String code) {
    return 'Request $code';
  }

  @override
  String get zzBlockHungEnd => '';
}
