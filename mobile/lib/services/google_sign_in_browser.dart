import 'package:flutter/services.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';

// Sign in with Google in the system's in-app browser (Chrome Auth Tab on
// Android, ASWebAuthenticationSession on iOS) — Google refuses sign-ins in
// an embedded WebView. Keycloak sends the browser on to Google and back to
// legalmate://auth/google?code=…&state=…, where the browser closes by
// itself (the same scheme as the top-up return, services/payment_browser.dart).
// An interface so tests sign in without a browser.
abstract interface class GoogleSignInBrowser {
  static const redirectUri = 'legalmate://auth/google';

  // The redirect URL with Keycloak's query, or null when the user closed
  // the browser.
  Future<Uri?> open(String authorizationUrl);
}

class DeviceGoogleSignInBrowser implements GoogleSignInBrowser {
  @override
  Future<Uri?> open(String authorizationUrl) async {
    try {
      final result = await FlutterWebAuth2.authenticate(
        url: authorizationUrl,
        callbackUrlScheme: 'legalmate',
        // Shares the browser's cookies, so an account already signed in to
        // Google is offered straight away.
        options: const FlutterWebAuth2Options(preferEphemeral: false),
      );
      return Uri.tryParse(result);
    } on PlatformException catch (error) {
      if (error.code == 'CANCELED') return null;
      rethrow;
    }
  }
}
