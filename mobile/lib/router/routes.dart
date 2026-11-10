// Every path of the app, so no screen builds one from loose strings.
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

  // A lawyer's public profile, full screen over the client tabs.
  static String lawyerProfile(String slug) =>
      '$lawyers/${Uri.encodeComponent(slug)}';
}
