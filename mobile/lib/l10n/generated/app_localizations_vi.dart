// ignore: unused_import
import 'package:intl/intl.dart' as intl;

import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Vietnamese (`vi`).
class AppLocalizationsVi extends AppLocalizations {
  AppLocalizationsVi([String locale = 'vi']) : super(locale);

  @override
  String get appName => 'LegalMateVN';

  @override
  String get connectionError =>
      'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.';

  @override
  String get email => 'Email';

  @override
  String get password => 'Mật khẩu';

  @override
  String get confirmPassword => 'Xác nhận mật khẩu';

  @override
  String get showPassword => 'Hiện mật khẩu';

  @override
  String get hidePassword => 'Ẩn mật khẩu';

  @override
  String get fullName => 'Họ và tên';

  @override
  String get namePlaceholder => 'Nguyễn Văn A';

  @override
  String get phone => 'Số điện thoại';

  @override
  String get dateOfBirth => 'Ngày sinh';

  @override
  String get minPasswordPlaceholder => 'Tối thiểu 8 ký tự';

  @override
  String get confirmPasswordPlaceholder => 'Nhập lại mật khẩu';

  @override
  String get passwordHint =>
      'Ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.';

  @override
  String get signIn => 'Đăng nhập';

  @override
  String get signingIn => 'Đang xử lý...';

  @override
  String get signOut => 'Đăng xuất';

  @override
  String get signOutTitle => 'Đăng xuất?';

  @override
  String get signOutBody =>
      'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản này không?';

  @override
  String get cancel => 'Hủy';

  @override
  String get register => 'Đăng ký';

  @override
  String get registering => 'Đang tạo tài khoản...';

  @override
  String get loginTitle => 'Đăng nhập LegalMateVN';

  @override
  String get loginSubtitle => 'Dùng chung cho khách hàng và luật sư';

  @override
  String get noAccount => 'Chưa có tài khoản?';

  @override
  String get hasAccount => 'Đã có tài khoản?';

  @override
  String get forgotPassword => 'Quên mật khẩu?';

  @override
  String get registerTitle => 'Đăng ký LegalMateVN';

  @override
  String get registerSubtitle => 'Tạo tài khoản để đặt lịch tư vấn với luật sư';

  @override
  String get registerAsClient => 'Khách hàng';

  @override
  String get registerAsLawyer => 'Luật sư';

  @override
  String get lawyerRegisterHint =>
      'Sau khi đăng ký, hãy đăng nhập để hoàn thiện hồ sơ hành nghề và gửi duyệt.';

  @override
  String get registerError => 'Không thể tạo tài khoản. Vui lòng thử lại sau.';

  @override
  String get forgotPasswordTitle => 'Quên mật khẩu';

  @override
  String get forgotPasswordSubtitle =>
      'Nhập email đã đăng ký, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.';

  @override
  String get forgotPasswordSubmit => 'Gửi yêu cầu';

  @override
  String get backToLogin => 'Quay lại đăng nhập';

  @override
  String get verifySentTitle => 'Kiểm tra email của bạn';

  @override
  String verifySentBody(String email) {
    return 'Chúng tôi đã gửi liên kết xác nhận tới $email. Mở liên kết trong email để kích hoạt tài khoản, sau đó quay lại app để đăng nhập.';
  }

  @override
  String get verifySentHint =>
      'Không thấy email? Hãy xem mục Spam hoặc Quảng cáo, hoặc gửi lại.';

  @override
  String get verifyResend => 'Gửi lại email xác nhận';

  @override
  String verifyResendIn(int seconds) {
    return 'Gửi lại sau $seconds giây';
  }

  @override
  String adminUseWeb(String url) {
    return 'Tài khoản quản trị không dùng được trên app. Vui lòng đăng nhập trang quản trị trên web: $url';
  }

  @override
  String get validationEmailRequired => 'Email là bắt buộc';

  @override
  String get validationEmailInvalid => 'Email không đúng định dạng';

  @override
  String get validationPasswordRequired => 'Mật khẩu là bắt buộc';

  @override
  String get validationNameRequired => 'Họ tên là bắt buộc';

  @override
  String get validationNameTooShort => 'Họ tên phải có ít nhất 4 ký tự';

  @override
  String get validationPhoneRequired => 'Số điện thoại là bắt buộc';

  @override
  String get validationPhoneInvalid =>
      'Số điện thoại phải là số điện thoại Việt Nam hợp lệ';

  @override
  String get validationDobRequired => 'Ngày sinh là bắt buộc';

  @override
  String get validationDobTooYoung => 'Bạn phải từ 14 tuổi trở lên';

  @override
  String get validationPasswordTooShort => 'Mật khẩu phải có ít nhất 8 ký tự';

  @override
  String get validationPasswordWeak =>
      'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt';

  @override
  String get validationConfirmPasswordRequired => 'Vui lòng nhập lại mật khẩu';

  @override
  String get validationPasswordMismatch => 'Mật khẩu xác nhận không khớp.';

  @override
  String get tabHome => 'Trang chủ';

  @override
  String get tabLawyers => 'Luật sư';

  @override
  String get tabConsultations => 'Lịch hẹn';

  @override
  String get tabMessages => 'Tin nhắn';

  @override
  String get tabEarnings => 'Thu nhập';

  @override
  String get tabAccount => 'Tài khoản';

  @override
  String get comingSoon => 'Màn hình này sẽ có ở bản cập nhật sau.';

  @override
  String get homeGuestTitle => 'Tư vấn pháp luật cùng luật sư đã kiểm duyệt';

  @override
  String get homeGuestBody =>
      'Đăng nhập để đặt lịch, tư vấn ngay và nhắn tin với luật sư.';

  @override
  String homeGreeting(String name) {
    return 'Xin chào, $name';
  }

  @override
  String get signInPrompt => 'Đăng nhập để xem mục này.';

  @override
  String get lawyerArea => 'Khu vực luật sư';

  @override
  String get roleClient => 'Khách hàng';

  @override
  String get roleLawyer => 'Luật sư';

  @override
  String get retry => 'Thử lại';
}
