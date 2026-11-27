import 'dart:typed_data';

import 'package:dio/dio.dart';

import '../models/account.dart';
import '../models/paged.dart';
import 'core/api_exception.dart';

// The signed-in user's own data: profile, password, deletion, wallet
// summary, notifications, and the lawyer's own profile status (as
// frontend/services/user.service.ts, notification.service.ts).
class AccountService {
  AccountService(this._dio);

  final Dio _dio;

  Future<UserProfile> me() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/users/me');
    return UserProfile.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // Name, phone, date of birth (yyyy-MM-dd); the email can't change. A
  // phone or date left out stays as it is (an account made through Google
  // starts without them).
  Future<UserProfile> updateProfile({
    required String name,
    String? phone,
    String? dateOfBirth,
  }) => guardApi(() async {
    final response = await _dio.patch<Map<String, dynamic>>(
      '/users/me',
      data: {'name': name, 'phone': ?phone, 'dateOfBirth': ?dateOfBirth},
    );
    return UserProfile.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // JPEG, PNG or WEBP up to 3 MB (checked again by the backend).
  Future<UserProfile> uploadAvatar({
    required Uint8List bytes,
    required String fileName,
    required String mimeType,
  }) => guardApi(() async {
    final response = await _dio.patch<Map<String, dynamic>>(
      '/users/me/avatar',
      data: FormData.fromMap({
        'file': MultipartFile.fromBytes(
          bytes,
          filename: fileName,
          contentType: DioMediaType.parse(mimeType),
        ),
      }),
    );
    return UserProfile.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  Future<UserProfile> removeAvatar() => guardApi(() async {
    final response = await _dio.delete<Map<String, dynamic>>(
      '/users/me/avatar',
    );
    return UserProfile.fromJson(response.data!['data'] as Map<String, dynamic>);
  });

  // Signs every other device out (keycloak-auth.md, "Phiên đăng nhập").
  Future<String> changePassword({
    required String currentPassword,
    required String newPassword,
  }) => guardApi(() async {
    final response = await _dio.patch<Map<String, dynamic>>(
      '/users/me/password',
      data: {'currentPassword': currentPassword, 'newPassword': newPassword},
    );
    return response.data!['message'] as String? ?? '';
  });

  // Days before a deleted account is erased for good.
  Future<int> deletionGraceDays() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/users/deletion-policy',
    );
    final data = response.data!['data'] as Map<String, dynamic>;
    return (data['graceDays'] as num?)?.toInt() ?? 14;
  });

  // Soft delete, confirmed with the password — or, for an account without
  // one, the code from requestDeletionCode. Refused (with the blockers in
  // `data`) while the wallet has money, a withdrawal is pending or a
  // consultation is under way.
  Future<void> deleteAccount({
    String? password,
    String? code,
    required DeletionReason reason,
    String? note,
  }) => guardApi(
    () => _dio.delete<void>(
      '/users/me',
      data: {
        'password': ?password,
        'code': ?code,
        'reason': reason.value,
        'note': ?note,
      },
    ),
  );

  Future<SignInMethods> signInMethods() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/users/me/sign-in-methods',
    );
    return SignInMethods.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  // Only when the account has a password to sign in with instead.
  Future<String> unlinkGoogle() => guardApi(() async {
    final response = await _dio.delete<Map<String, dynamic>>(
      '/users/me/sign-in-methods/google',
    );
    return response.data!['message'] as String? ?? '';
  });

  // Mails the 6-digit code (10 minutes, a new one at most once a minute).
  // Answers the masked address it went to.
  Future<String> requestDeletionCode() => guardApi(() async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/users/me/deletion-code',
    );
    final data = response.data!['data'] as Map<String, dynamic>;
    return data['sentTo'] as String? ?? '';
  });

  Future<WalletSummary> wallet() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/wallets/me');
    return WalletSummary.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });

  Future<int> unreadNotifications() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/notifications/unread-count',
    );
    final data = response.data!['data'] as Map<String, dynamic>;
    return (data['count'] as num?)?.toInt() ?? 0;
  });

  Future<Paged<AppNotification>> notifications({int page = 1}) =>
      guardApi(() async {
        final response = await _dio.get<Map<String, dynamic>>(
          '/notifications',
          queryParameters: {'page': page, 'limit': 20},
        );
        return Paged.fromEnvelope(response.data!, AppNotification.fromJson);
      });

  Future<void> markNotificationRead(int id) =>
      guardApi(() => _dio.patch<void>('/notifications/$id/read'));

  Future<void> markAllNotificationsRead() =>
      guardApi(() => _dio.patch<void>('/notifications/read-all'));

  Future<MyLawyerOverview> myLawyerProfile() => guardApi(() async {
    final response = await _dio.get<Map<String, dynamic>>('/lawyers/me');
    return MyLawyerOverview.fromJson(
      response.data!['data'] as Map<String, dynamic>,
    );
  });
}
