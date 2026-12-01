import 'package:dio/dio.dart';

import '../models/auth.dart';
import '../models/auth_user.dart';
import 'core/api_exception.dart';

// The /auth endpoints, as frontend/services/auth.service.ts. Every method
// throws ApiException on failure. The /auth requests go out without the
// access token (see AuthInterceptor).
class AuthService {
  AuthService(this._dio);

  final Dio _dio;

  // No `portal`: the app has one sign-in screen for clients and lawyers,
  // and turns admins away itself (AuthController.login).
  Future<LoginResult> login(String email, String password) =>
      guardApi(() async {
        final response = await _dio.post<Map<String, dynamic>>(
          '/auth/login',
          data: {'email': email, 'password': password},
        );
        return LoginResult.fromJson(
          response.data!['data'] as Map<String, dynamic>,
        );
      });

  Future<GoogleSignInConfig> googleConfig() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/auth/google');
    return GoogleSignInConfig.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  // The end of the trip to Google: the code Keycloak sent to the app's
  // redirect URI and the PKCE verifier that started it. Signs in like
  // login(); a first sign-in makes the client account on the way. 403 with
  // data.accountRole for a lawyer's or admin's account (Google is for
  // clients only).
  Future<LoginResult> googleSignIn({
    required String code,
    required String codeVerifier,
    required String redirectUri,
  }) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/google',
      data: {
        'code': code,
        'codeVerifier': codeVerifier,
        'redirectUri': redirectUri,
      },
    );
    return LoginResult.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // 401 when the session is over (expired, ended, account locked or
  // deleted), 503 when Keycloak doesn't answer.
  Future<LoginResult> refresh(String refreshToken) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/refresh',
      data: {'refresh_token': refreshToken},
    );
    return LoginResult.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // Ends the Keycloak session of this device only. Always 200.
  Future<void> logout(String refreshToken) => guardApi(() async {
    await _dio.post<void>(
      '/auth/logout',
      data: {'refresh_token': refreshToken},
    );
  });

  // A client account. Answers with the new user; the account is usable once
  // the email link (sent by Keycloak) is opened.
  Future<AuthUser> register(RegisterPayload payload) =>
      _register('/auth/register', payload);

  // A lawyer account with an empty draft profile, completed after sign-in.
  Future<AuthUser> registerLawyer(RegisterPayload payload) =>
      _register('/auth/register-lawyer', payload);

  Future<AuthUser> _register(String path, RegisterPayload payload) => guardApi(
    () async {
      final response = await _dio.post<Map<String, dynamic>>(
        path,
        data: payload.toJson(),
      );
      return AuthUser.fromJson(response.data!['data'] as Map<String, dynamic>);
    },
  );

  // The same message whether or not the email has an account waiting.
  Future<String> resendVerification(String email) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/resend-verification',
      data: {'email': email},
    );
    return response.data!['message'] as String? ?? '';
  });

  // The reset link in the email opens the reset screen (a deep link,
  // router/routes/deep_link_routes.dart) or the web page.
  Future<String> forgotPassword(String email) => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/auth/forgot-password',
      data: {'email': email},
    );
    return response.data!['message'] as String? ?? '';
  });

  // The token from the reset link; 400 when it is unknown, used or expired.
  Future<void> resetPassword({
    required String token,
    required String newPassword,
  }) => guardApi(() async {
    await _dio.post<void>(
      '/auth/reset-password',
      data: {'token': token, 'newPassword': newPassword},
    );
  });
}
