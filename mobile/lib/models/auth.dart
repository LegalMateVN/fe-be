import 'auth_user.dart';

// The answer of POST /auth/login and POST /auth/refresh. The app sends no
// Origin header, so the backend puts the refresh token in the body (the web
// gets it as an HttpOnly cookie instead). Lifetimes are in seconds.
class LoginResult {
  const LoginResult({
    required this.accessToken,
    required this.expiresIn,
    required this.refreshToken,
    required this.refreshExpiresIn,
    required this.user,
  });

  final String accessToken;
  final int expiresIn;
  final String refreshToken;
  final int refreshExpiresIn;
  final AuthUser user;

  factory LoginResult.fromJson(Map<String, dynamic> json) => LoginResult(
    accessToken: json['access_token'] as String,
    expiresIn: (json['expires_in'] as num?)?.toInt() ?? 0,
    refreshToken: json['refresh_token'] as String,
    refreshExpiresIn: (json['refresh_expires_in'] as num?)?.toInt() ?? 0,
    user: AuthUser.fromJson(json['user'] as Map<String, dynamic>),
  );
}

class RegisterPayload {
  const RegisterPayload({
    required this.name,
    required this.email,
    required this.phone,
    required this.password,
    required this.dateOfBirth,
    required this.acceptTerms,
  });

  final String name;
  final String email;
  final String phone;
  final String password;
  // yyyy-MM-dd.
  final String dateOfBirth;
  // The sign-up checkbox: the legal documents (models/legal.dart). The
  // backend refuses a sign-up without it.
  final bool acceptTerms;

  Map<String, dynamic> toJson() => {
    'name': name,
    'email': email,
    'phone': phone,
    'password': password,
    'dateOfBirth': dateOfBirth,
    'acceptTerms': acceptTerms,
  };
}
