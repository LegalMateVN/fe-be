// Small read models behind the account and home screens.

// GET /wallets/me (VND).
class WalletSummary {
  const WalletSummary({required this.balance, required this.pendingBalance});

  final int balance;
  // Held for withdrawals waiting to be paid out.
  final int pendingBalance;

  factory WalletSummary.fromJson(Map<String, dynamic> json) => WalletSummary(
    balance: (json['balance'] as num?)?.toInt() ?? 0,
    pendingBalance: (json['pendingBalance'] as num?)?.toInt() ?? 0,
  );
}

enum VerificationStatus {
  draft,
  pending,
  approved,
  rejected;

  static VerificationStatus parse(Object? value) => switch (value) {
    'pending' => pending,
    'approved' => approved,
    'rejected' => rejected,
    _ => draft,
  };
}

// The part of GET /lawyers/me the lawyer's overview shows.
class MyLawyerOverview {
  const MyLawyerOverview({
    required this.slug,
    required this.verificationStatus,
    required this.availableNow,
    this.rejectionReason,
  });

  final String slug;
  final VerificationStatus verificationStatus;
  // The stored "available for instant consultations" switch.
  final bool availableNow;
  final String? rejectionReason;

  factory MyLawyerOverview.fromJson(Map<String, dynamic> json) =>
      MyLawyerOverview(
        slug: json['slug'] as String? ?? '',
        verificationStatus: VerificationStatus.parse(
          json['verificationStatus'],
        ),
        availableNow: json['availabilityStatus'] == 'available_now',
        rejectionReason: json['rejectionReason'] as String?,
      );
}

// GET /users/me: the signed-in user's editable profile.
class UserProfile {
  const UserProfile({
    required this.id,
    required this.name,
    required this.email,
    this.phone,
    this.dateOfBirth,
    this.avatarUrl,
    this.isActive = true,
    this.createdAt,
    this.termsAcceptedAt,
    this.termsVersion,
  });

  final String id;
  final String name;
  final String email;
  final String? phone;
  // yyyy-MM-dd.
  final String? dateOfBirth;
  final String? avatarUrl;
  final bool isActive;
  final DateTime? createdAt;
  // When this account agreed to the legal documents at sign-up, and to
  // which version. Null for older accounts.
  final DateTime? termsAcceptedAt;
  final String? termsVersion;

  factory UserProfile.fromJson(Map<String, dynamic> json) => UserProfile(
    id: '${json['id']}',
    name: json['name'] as String? ?? '',
    email: json['email'] as String? ?? '',
    phone: json['phone'] as String?,
    dateOfBirth: json['dateOfBirth'] as String?,
    avatarUrl: json['avatarUrl'] as String?,
    isActive: json['isActive'] as bool? ?? true,
    createdAt: DateTime.tryParse(json['created_At'] as String? ?? ''),
    termsAcceptedAt: DateTime.tryParse(
      json['termsAcceptedAt'] as String? ?? '',
    ),
    termsVersion: json['termsVersion'] as String?,
  );
}

// Why the user deletes their account (backend DeletionReason), in the
// order the web lists them; "other" needs a note.
enum DeletionReason {
  noLongerNeeded('no_longer_needed'),
  foundAlternative('found_alternative'),
  poorExperience('poor_experience'),
  privacyConcern('privacy_concern'),
  other('other');

  const DeletionReason(this.value);

  final String value;
}

// An in-app notification (GET /notifications): its text is built on the
// device from `type` and `data`, like the web's notification bell.
class AppNotification {
  const AppNotification({
    required this.id,
    required this.type,
    required this.data,
    required this.createdAt,
    this.readAt,
  });

  final int id;
  final String type;
  final Map<String, dynamic> data;
  final DateTime createdAt;
  final DateTime? readAt;

  bool get isRead => readAt != null;

  AppNotification markedRead() => AppNotification(
    id: id,
    type: type,
    data: data,
    createdAt: createdAt,
    readAt: readAt ?? DateTime.now(),
  );

  factory AppNotification.fromJson(Map<String, dynamic> json) =>
      AppNotification(
        id: (json['id'] as num).toInt(),
        type: json['type'] as String? ?? '',
        data: (json['data'] as Map?)?.cast<String, dynamic>() ?? const {},
        createdAt: DateTime.parse(json['createdAt'] as String),
        readAt: DateTime.tryParse(json['readAt'] as String? ?? ''),
      );
}

// GET /users/me/sign-in-methods (keycloak-auth.md, "Đăng nhập bằng
// Google"): an account made through Google has no password until one is
// set, so it gets "Set a password" instead of "Change password" and
// confirms its deletion with a mailed code.
class SignInMethods {
  const SignInMethods({required this.password, required this.google});

  // What to assume when the backend can't say: the screens as before.
  static const passwordOnly = SignInMethods(password: true, google: false);

  final bool password;
  final bool google;

  factory SignInMethods.fromJson(Map<String, dynamic> json) => SignInMethods(
    password: json['password'] as bool? ?? true,
    google: json['google'] as bool? ?? false,
  );
}
