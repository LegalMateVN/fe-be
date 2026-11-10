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

  // A lawyer's public profile, full screen over the client tabs.
  static String lawyerProfile(String slug) =>
      '$lawyers/${Uri.encodeComponent(slug)}';
}
