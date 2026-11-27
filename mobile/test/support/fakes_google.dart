import 'package:legalmate/services/google_sign_in_browser.dart';

// Keycloak and Google in a test: records the URL the app opened and comes
// back with `answer(openedUrl)` — the redirect to legalmate://auth/google —
// or null as if the user closed the browser.
class FakeGoogleSignInBrowser implements GoogleSignInBrowser {
  FakeGoogleSignInBrowser(this.answer);

  // Signs in: the code, with the state the app sent.
  FakeGoogleSignInBrowser.signsIn([String code = 'code-1'])
    : answer = ((opened) => Uri.parse(GoogleSignInBrowser.redirectUri).replace(
        queryParameters: {
          'code': code,
          'state': opened.queryParameters['state'],
        },
      ));

  Uri? Function(Uri opened) answer;
  final opened = <Uri>[];

  @override
  Future<Uri?> open(String authorizationUrl) async {
    final url = Uri.parse(authorizationUrl);
    opened.add(url);
    return answer(url);
  }
}

const googleConfigJson = {
  'enabled': true,
  'authorizationEndpoint':
      'http://localhost:8080/realms/legalmate/protocol/openid-connect/auth',
  'clientId': 'legalmate-backend',
};
