import 'package:dio/dio.dart';

import 'api_exception.dart';
import 'auth_session.dart';

// One Dio for the whole app, as frontend/services/api-client.ts. The
// interceptor is added once the session exists (it needs the Dio for
// /auth/refresh): see apiClientProvider.
Dio createDio(String baseUrl) => Dio(
  BaseOptions(
    baseUrl: baseUrl,
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 30),
    contentType: Headers.jsonContentType,
    responseType: ResponseType.json,
  ),
);

// Adds the access token and the language, and recovers from an expired
// token: a 401 on an ordinary request refreshes once (shared by every
// request failing at the same time, see AuthSession.refresh) and sends the
// request again. When the session itself is over, AuthSession.ended fires
// and the app goes back to signed out. A 401 from an /auth request (a wrong
// password on /auth/login) is the screen's to show.
class AuthInterceptor extends Interceptor {
  AuthInterceptor({
    required this.dio,
    required this.session,
    required this.language,
  });

  static const _retriedKey = 'legalmate.retried';

  final Dio dio;
  final AuthSession session;
  // "vi" or "en", read for each request.
  final String Function() language;

  @override
  Future<void> onRequest(
    RequestOptions options,
    RequestInterceptorHandler handler,
  ) async {
    // The backend translates every message based on this header.
    options.headers['Accept-Language'] = language();
    // Tells the backend a sign-in comes from the app: one app session per
    // account, so signing in on another phone ends this one, and its next
    // refresh answers 401 "signed in on another device" (keycloak-auth.md,
    // "Một phiên cho mỗi loại thiết bị"). AuthSession.ended then shows that
    // message on the sign-in screen.
    options.headers['X-Client'] = 'app';
    if (!_isSessionRequest(options)) {
      try {
        final token = await session.validAccessToken();
        if (token != null) options.headers['Authorization'] = 'Bearer $token';
      } on ApiException catch (error) {
        // Backend unreachable while refreshing: fail this request, keep the
        // session.
        return handler.reject(
          DioException(requestOptions: options, error: error),
        );
      }
    }
    handler.next(options);
  }

  @override
  Future<void> onError(
    DioException err,
    ErrorInterceptorHandler handler,
  ) async {
    final options = err.requestOptions;
    if (err.response?.statusCode != 401 ||
        _isSessionRequest(options) ||
        options.extra[_retriedKey] == true ||
        !session.isActive) {
      return handler.next(err);
    }

    final String? token;
    try {
      token = await session.refresh();
    } on ApiException {
      return handler.next(err);
    }
    if (token == null) return handler.next(err);

    options.extra[_retriedKey] = true;
    options.headers['Authorization'] = 'Bearer $token';
    try {
      handler.resolve(await dio.fetch<dynamic>(options));
    } on DioException catch (retryError) {
      handler.next(retryError);
    }
  }

  static bool _isSessionRequest(RequestOptions options) =>
      options.path.startsWith('/auth/');
}
