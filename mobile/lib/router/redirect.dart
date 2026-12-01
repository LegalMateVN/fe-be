import '../models/auth_user.dart';
import '../state/auth_state.dart';
import 'routes.dart';

// Keeps each role in its own area, as the web's portals do
// (phase2-data-model.md §2): a lawyer never sees the client menu and a
// client never sees the lawyer area. Admins never get a session in the app.
String? redirectFor(AuthState auth, String location) {
  if (auth is AuthRestoring) {
    return location == Routes.splash ? null : Routes.splash;
  }

  // The reset link works whoever is signed in, as on the web.
  if (location == Routes.resetPassword) return null;
  // So do the legal documents: read before signing up, and by a lawyer
  // from their own area (the web's /legal pages sit outside every portal).
  if (Routes.isLegalDocument(location)) return null;

  final inLawyerArea =
      location == Routes.lawyerArea ||
      location.startsWith('${Routes.lawyerArea}/');
  final onAuthPage = Routes.authPages.contains(location);
  final onOwnPage =
      location == Routes.me || location.startsWith('${Routes.me}/');
  if (onOwnPage) return auth is SignedIn ? null : Routes.login;

  switch (auth) {
    case SignedIn(user: AuthUser(role: UserRole.lawyer)):
      if (location == Routes.lawyerArea || !inLawyerArea) {
        return Routes.lawyerHome;
      }
      return null;
    case SignedIn():
      return inLawyerArea || onAuthPage || location == Routes.splash
          ? Routes.home
          : null;
    case SignedOut():
      if (inLawyerArea) return Routes.login;
      return location == Routes.splash ? Routes.home : null;
    case AuthRestoring():
      return null;
  }
}
