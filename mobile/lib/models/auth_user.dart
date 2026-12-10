// Mirrors AuthUser in frontend/types/auth.ts. `admin` stands for the
// platform's staff: the admin and the accountant both work on the web and
// are turned away by the app, so it never needs to tell them apart.
enum UserRole {
  user,
  lawyer,
  admin;

  static UserRole parse(Object? value) => switch (value) {
    'lawyer' => UserRole.lawyer,
    'admin' || 'accountant' => UserRole.admin,
    _ => UserRole.user,
  };
}

class AuthUser {
  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    required this.role,
    this.phone,
    this.avatarUrl,
  });

  // The backend sends ids as numbers; kept as text so the app never does
  // arithmetic on them.
  final String id;
  final String name;
  final String email;
  final UserRole role;
  final String? phone;
  final String? avatarUrl;

  factory AuthUser.fromJson(Map<String, dynamic> json) => AuthUser(
    id: '${json['id']}',
    name: json['name'] as String? ?? '',
    email: json['email'] as String? ?? '',
    role: UserRole.parse(json['role']),
    phone: json['phone'] as String?,
    avatarUrl: json['avatarUrl'] as String?,
  );

  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'email': email,
    'role': role.name,
    'phone': phone,
    'avatarUrl': avatarUrl,
  };
}
