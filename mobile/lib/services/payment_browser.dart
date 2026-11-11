import 'package:flutter/services.dart';
import 'package:flutter_web_auth_2/flutter_web_auth_2.dart';

// The gateway's checkout page in an in-app browser (Chrome Auth Tab on
// Android, ASWebAuthenticationSession on iOS) that closes by itself when
// the gateway sends the user back to legalmate://topup-result/:orderCode
// (the backend's APP_TOPUP_RETURN_URL, mobile-app.md §7). An interface so
// tests pay without a browser.
abstract interface class PaymentBrowser {
  // The return URL with the gateway's query (resultCode, cancel...), or
  // null when the user closed the browser first.
  Future<Uri?> open(String checkoutUrl);
}

class DevicePaymentBrowser implements PaymentBrowser {
  static const callbackScheme = 'legalmate';

  @override
  Future<Uri?> open(String checkoutUrl) async {
    try {
      final result = await FlutterWebAuth2.authenticate(
        url: checkoutUrl,
        callbackUrlScheme: callbackScheme,
        // No "wants to use ... to sign in" prompt on iOS; a payment page
        // needs no shared cookies.
        options: const FlutterWebAuth2Options(preferEphemeral: true),
      );
      return Uri.tryParse(result);
    } on PlatformException catch (error) {
      if (error.code == 'CANCELED') return null;
      rethrow;
    }
  }
}
