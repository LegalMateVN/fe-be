// Every path of the app, so no screen builds one from loose strings.
//
// Steps 4-10 of mobile-app.md are split between two people (§11): add a
// new path only at the end of your own block below, never in the other
// one, so two branches never touch the same lines.
abstract final class Routes {
  static const splash = '/splash';
  static const login = '/login';
  static const register = '/register';
  static const forgotPassword = '/forgot-password';

  // Client area: public like the web's client pages, sign-in only where an
  // account is needed.
  static const home = '/';
  static const lawyers = '/lawyers';
  static const assistant = '/assistant';
  static const consultations = '/consultations';
  static const account = '/account';

  // Lawyer area, lawyers only (the web's /lawyer/*).
  static const lawyerArea = '/lawyer';
  static const lawyerHome = '/lawyer/home';
  static const lawyerConsultations = '/lawyer/consultations';
  static const lawyerMessages = '/lawyer/messages';
  static const lawyerEarnings = '/lawyer/earnings';
  static const lawyerAccount = '/lawyer/account';

  static const authPages = {login, register, forgotPassword};

  // The signed-in user's own pages, for both roles (pushed over either
  // area).
  static const me = '/me';
  static const profile = '/me/profile';
  static const changePassword = '/me/password';
  static const deleteAccount = '/me/delete';
  static const settings = '/me/settings';
  static const notifications = '/me/notifications';

  // The source document of a citation, as a PDF opened at `page`.
  static const documentViewer = '/documents/:id';
  static String document(int id, {int? page, String? title}) => Uri(
    path: '/documents/$id',
    queryParameters: {if (page != null) 'page': '$page', 'title': ?title},
  ).toString();

  // An AI answer's Word export, viewed in the app as a PDF.
  static const answerPdfViewer = '/answers/:sessionId/:messageId';
  static String answerPdf(int sessionId, String messageId, {String? title}) =>
      Uri(
        path: '/answers/$sessionId/${Uri.encodeComponent(messageId)}',
        queryParameters: {'title': ?title},
      ).toString();

  // A VAT invoice's PDF, by its lookup code (from the consultation page).
  static const invoicePdfViewer = '/invoices/:code';
  static String invoicePdf(String lookupCode, {String? title}) => Uri(
    path: '/invoices/${Uri.encodeComponent(lookupCode)}',
    queryParameters: {'title': ?title},
  ).toString();

  // A legal document (terms of use, privacy policy, rules for lawyers):
  // readable by everyone — signed out (the sign-up form links to it), a
  // client or a lawyer (redirect.dart lets it through any area's rules).
  static const legalDocumentPattern = '/legal/:slug';
  static String legalDocument(String slug) =>
      '/legal/${Uri.encodeComponent(slug)}';
  static bool isLegalDocument(String location) =>
      location.startsWith('/legal/');
  // The documents that apply to the account, from the Account tab.
  static const legalDocuments = '/me/legal';

  // The user guide and one of its topics, from the Account tab.
  static const guide = '/me/guide';
  static const guideTopicPattern = '/me/guide/:slug';
  static String guideTopic(String slug) =>
      '/me/guide/${Uri.encodeComponent(slug)}';

  // A lawyer's public profile, full screen over the client tabs.
  static String lawyerProfile(String slug) =>
      '$lawyers/${Uri.encodeComponent(slug)}';

  // All of a lawyer's reviews, with Shopee-style filters; `rating` opens
  // it on that many stars (a bar of the profile's breakdown).
  static const lawyerReviewsPattern = '/lawyers/:slug/reviews';
  static String lawyerReviews(String slug, {int? rating}) =>
      '${lawyerProfile(slug)}/reviews${rating == null ? '' : '?rating=$rating'}';

  // ---------------------------------------------------------------------
  // Hoàng: booking, consultations, the lawyer area (steps 4 and 8).
  // Screens in router/routes/booking_routes.dart and lawyer_area_routes.dart.

  // Booking a lawyer (service, mode, slot, description, confirmation).
  // `query` prefills it (BookingPrefill.toQuery: the AI's draft, "book
  // again").
  static const bookingPattern = '/lawyers/:slug/book';
  static String booking(String slug, {Map<String, String> query = const {}}) =>
      '${lawyerProfile(slug)}/book'
      '${query.isEmpty ? '' : '?${Uri(queryParameters: query).query}'}';

  // A client's consultation: details, the instant countdown, review, report.
  static const consultationPattern = '/consultations/:slug';
  static String consultation(String slug) =>
      '$consultations/${Uri.encodeComponent(slug)}';

  // A lawyer's consultation: accept, reject, cancel, submit the summary.
  static const lawyerConsultationPattern = '/lawyer/consultations/:slug';
  static String lawyerConsultation(String slug) =>
      '$lawyerConsultations/${Uri.encodeComponent(slug)}';

  static const lawyerServices = '/lawyer/services';
  static const lawyerSchedule = '/lawyer/schedule';
  static const lawyerPractice = '/lawyer/practice';
  static const lawyerPreview = '/lawyer/preview';

  // The lawyer's AI assistant, full screen over the tabs (opened from the
  // round AI button): their own data and the law (staff-ai-assistant.md).
  static const lawyerAssistant = '/lawyer/assistant';

  // Adding a service, or editing one of the lawyer's.
  static const lawyerServiceNew = '/lawyer/services/new';
  static const lawyerServiceEditPattern = '/lawyer/services/:id/edit';
  static String lawyerServiceEdit(int id) => '$lawyerServices/$id/edit';

  // The client's voucher wallet (accountant-voucher.md § B7).
  static const vouchers = '/vouchers';

  // (Hoàng: new paths above this line.)

  // ---------------------------------------------------------------------
  // Hùng: wallet, messages, calls (steps 5-7). Under /me/ because both
  // roles open them (lawyers have no top-up, the screen hides it).
  // Screens in router/routes/wallet_routes.dart and messaging_routes.dart.

  static const wallet = '/me/wallet';
  static const walletTopup = '/me/wallet/topup';
  static const topupResultPattern = '/me/wallet/topups/:orderCode';
  // `gatewayQuery`: what the gateway put on the return URL (resultCode,
  // cancel...), passed through as the web's result page gets it.
  static String topupResult(
    String orderCode, {
    Map<String, String>? gatewayQuery,
  }) => Uri(
    path: '$wallet/topups/${Uri.encodeComponent(orderCode)}',
    queryParameters: gatewayQuery == null || gatewayQuery.isEmpty
        ? null
        : gatewayQuery,
  ).toString();
  static const withdraw = '/me/wallet/withdraw';
  static const bankAccounts = '/me/wallet/bank-accounts';

  // The client's inbox (the lawyer's is the lawyerMessages tab) and one
  // conversation, for both roles.
  static const messages = '/me/messages';
  static const conversationPattern = '/me/messages/:slug';
  static String conversation(String slug) =>
      '$messages/${Uri.encodeComponent(slug)}';

  // A call of the conversation's consultation. `video` starts it with the
  // camera on (the web's "Gọi video").
  static const callPattern = '/me/call/:slug';
  static String call(String conversationSlug, {bool video = false}) =>
      '/me/call/${Uri.encodeComponent(conversationSlug)}'
      '${video ? '?video=1' : ''}';
  static bool isCall(String path, String conversationSlug) =>
      path == '/me/call/$conversationSlug' ||
      path == '/me/call/${Uri.encodeComponent(conversationSlug)}';
  static bool isAnyCall(String path) => path.startsWith('/me/call/');

  // Opened from the links in emails (router/routes/deep_link_routes.dart):
  // a new password from the reset link, and the sign-in screen with the
  // "email confirmed" notice the confirmation link ends on.
  static const resetPassword = '/reset-password';
  static String resetPasswordWith(String token) =>
      Uri(path: resetPassword, queryParameters: {'token': token}).toString();
  static const loginVerified = '$login?verified=1';

  // (Hùng: new paths above this line.)
}
