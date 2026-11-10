import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_en.dart';
import 'app_localizations_vi.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'generated/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegate, GlobalCupertinoLocalizations.delegate,
  /// and GlobalWidgetsLocalizations.delegate.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        GlobalMaterialLocalizations.delegate,
        GlobalCupertinoLocalizations.delegate,
        GlobalWidgetsLocalizations.delegate,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('vi'),
  ];

  /// No description provided for @appName.
  ///
  /// In vi, this message translates to:
  /// **'LegalMateVN'**
  String get appName;

  /// No description provided for @connectionError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể kết nối đến máy chủ. Vui lòng thử lại sau.'**
  String get connectionError;

  /// No description provided for @email.
  ///
  /// In vi, this message translates to:
  /// **'Email'**
  String get email;

  /// No description provided for @password.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu'**
  String get password;

  /// No description provided for @confirmPassword.
  ///
  /// In vi, this message translates to:
  /// **'Xác nhận mật khẩu'**
  String get confirmPassword;

  /// No description provided for @showPassword.
  ///
  /// In vi, this message translates to:
  /// **'Hiện mật khẩu'**
  String get showPassword;

  /// No description provided for @hidePassword.
  ///
  /// In vi, this message translates to:
  /// **'Ẩn mật khẩu'**
  String get hidePassword;

  /// No description provided for @fullName.
  ///
  /// In vi, this message translates to:
  /// **'Họ và tên'**
  String get fullName;

  /// No description provided for @namePlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Nguyễn Văn A'**
  String get namePlaceholder;

  /// No description provided for @phone.
  ///
  /// In vi, this message translates to:
  /// **'Số điện thoại'**
  String get phone;

  /// No description provided for @dateOfBirth.
  ///
  /// In vi, this message translates to:
  /// **'Ngày sinh'**
  String get dateOfBirth;

  /// No description provided for @minPasswordPlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Tối thiểu 8 ký tự'**
  String get minPasswordPlaceholder;

  /// No description provided for @confirmPasswordPlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Nhập lại mật khẩu'**
  String get confirmPasswordPlaceholder;

  /// No description provided for @passwordHint.
  ///
  /// In vi, this message translates to:
  /// **'Ít nhất 8 ký tự, gồm chữ hoa, chữ thường, số và ký tự đặc biệt.'**
  String get passwordHint;

  /// No description provided for @signIn.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập'**
  String get signIn;

  /// No description provided for @signingIn.
  ///
  /// In vi, this message translates to:
  /// **'Đang xử lý...'**
  String get signingIn;

  /// No description provided for @signOut.
  ///
  /// In vi, this message translates to:
  /// **'Đăng xuất'**
  String get signOut;

  /// No description provided for @signOutTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đăng xuất?'**
  String get signOutTitle;

  /// No description provided for @signOutBody.
  ///
  /// In vi, this message translates to:
  /// **'Bạn có chắc chắn muốn đăng xuất khỏi tài khoản này không?'**
  String get signOutBody;

  /// No description provided for @cancel.
  ///
  /// In vi, this message translates to:
  /// **'Hủy'**
  String get cancel;

  /// No description provided for @register.
  ///
  /// In vi, this message translates to:
  /// **'Đăng ký'**
  String get register;

  /// No description provided for @registering.
  ///
  /// In vi, this message translates to:
  /// **'Đang tạo tài khoản...'**
  String get registering;

  /// No description provided for @loginTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập LegalMateVN'**
  String get loginTitle;

  /// No description provided for @loginSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Dùng chung cho khách hàng và luật sư'**
  String get loginSubtitle;

  /// No description provided for @noAccount.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có tài khoản?'**
  String get noAccount;

  /// No description provided for @hasAccount.
  ///
  /// In vi, this message translates to:
  /// **'Đã có tài khoản?'**
  String get hasAccount;

  /// No description provided for @forgotPassword.
  ///
  /// In vi, this message translates to:
  /// **'Quên mật khẩu?'**
  String get forgotPassword;

  /// No description provided for @registerTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đăng ký LegalMateVN'**
  String get registerTitle;

  /// No description provided for @registerSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Tạo tài khoản để đặt lịch tư vấn với luật sư'**
  String get registerSubtitle;

  /// No description provided for @registerAsClient.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng'**
  String get registerAsClient;

  /// No description provided for @registerAsLawyer.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư'**
  String get registerAsLawyer;

  /// No description provided for @lawyerRegisterHint.
  ///
  /// In vi, this message translates to:
  /// **'Sau khi đăng ký, hãy đăng nhập để hoàn thiện hồ sơ hành nghề và gửi duyệt.'**
  String get lawyerRegisterHint;

  /// No description provided for @registerError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể tạo tài khoản. Vui lòng thử lại sau.'**
  String get registerError;

  /// No description provided for @forgotPasswordTitle.
  ///
  /// In vi, this message translates to:
  /// **'Quên mật khẩu'**
  String get forgotPasswordTitle;

  /// No description provided for @forgotPasswordSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Nhập email đã đăng ký, chúng tôi sẽ gửi hướng dẫn đặt lại mật khẩu.'**
  String get forgotPasswordSubtitle;

  /// No description provided for @forgotPasswordSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi yêu cầu'**
  String get forgotPasswordSubmit;

  /// No description provided for @backToLogin.
  ///
  /// In vi, this message translates to:
  /// **'Quay lại đăng nhập'**
  String get backToLogin;

  /// No description provided for @verifySentTitle.
  ///
  /// In vi, this message translates to:
  /// **'Kiểm tra email của bạn'**
  String get verifySentTitle;

  /// No description provided for @verifySentBody.
  ///
  /// In vi, this message translates to:
  /// **'Chúng tôi đã gửi liên kết xác nhận tới {email}. Mở liên kết trong email để kích hoạt tài khoản, sau đó quay lại app để đăng nhập.'**
  String verifySentBody(String email);

  /// No description provided for @verifySentHint.
  ///
  /// In vi, this message translates to:
  /// **'Không thấy email? Hãy xem mục Spam hoặc Quảng cáo, hoặc gửi lại.'**
  String get verifySentHint;

  /// No description provided for @verifyResend.
  ///
  /// In vi, this message translates to:
  /// **'Gửi lại email xác nhận'**
  String get verifyResend;

  /// No description provided for @verifyResendIn.
  ///
  /// In vi, this message translates to:
  /// **'Gửi lại sau {seconds} giây'**
  String verifyResendIn(int seconds);

  /// No description provided for @adminUseWeb.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản quản trị không dùng được trên app. Vui lòng đăng nhập trang quản trị trên web: {url}'**
  String adminUseWeb(String url);

  /// No description provided for @validationEmailRequired.
  ///
  /// In vi, this message translates to:
  /// **'Email là bắt buộc'**
  String get validationEmailRequired;

  /// No description provided for @validationEmailInvalid.
  ///
  /// In vi, this message translates to:
  /// **'Email không đúng định dạng'**
  String get validationEmailInvalid;

  /// No description provided for @validationPasswordRequired.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu là bắt buộc'**
  String get validationPasswordRequired;

  /// No description provided for @validationNameRequired.
  ///
  /// In vi, this message translates to:
  /// **'Họ tên là bắt buộc'**
  String get validationNameRequired;

  /// No description provided for @validationNameTooShort.
  ///
  /// In vi, this message translates to:
  /// **'Họ tên phải có ít nhất 4 ký tự'**
  String get validationNameTooShort;

  /// No description provided for @validationPhoneRequired.
  ///
  /// In vi, this message translates to:
  /// **'Số điện thoại là bắt buộc'**
  String get validationPhoneRequired;

  /// No description provided for @validationPhoneInvalid.
  ///
  /// In vi, this message translates to:
  /// **'Số điện thoại phải là số điện thoại Việt Nam hợp lệ'**
  String get validationPhoneInvalid;

  /// No description provided for @validationDobRequired.
  ///
  /// In vi, this message translates to:
  /// **'Ngày sinh là bắt buộc'**
  String get validationDobRequired;

  /// No description provided for @validationDobTooYoung.
  ///
  /// In vi, this message translates to:
  /// **'Bạn phải từ 14 tuổi trở lên'**
  String get validationDobTooYoung;

  /// No description provided for @validationPasswordTooShort.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu phải có ít nhất 8 ký tự'**
  String get validationPasswordTooShort;

  /// No description provided for @validationPasswordWeak.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt'**
  String get validationPasswordWeak;

  /// No description provided for @validationConfirmPasswordRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng nhập lại mật khẩu'**
  String get validationConfirmPasswordRequired;

  /// No description provided for @validationPasswordMismatch.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu xác nhận không khớp.'**
  String get validationPasswordMismatch;

  /// No description provided for @tabHome.
  ///
  /// In vi, this message translates to:
  /// **'Trang chủ'**
  String get tabHome;

  /// No description provided for @tabLawyers.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư'**
  String get tabLawyers;

  /// No description provided for @tabConsultations.
  ///
  /// In vi, this message translates to:
  /// **'Lịch hẹn'**
  String get tabConsultations;

  /// No description provided for @tabMessages.
  ///
  /// In vi, this message translates to:
  /// **'Tin nhắn'**
  String get tabMessages;

  /// No description provided for @tabEarnings.
  ///
  /// In vi, this message translates to:
  /// **'Thu nhập'**
  String get tabEarnings;

  /// No description provided for @tabAccount.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản'**
  String get tabAccount;

  /// No description provided for @comingSoon.
  ///
  /// In vi, this message translates to:
  /// **'Màn hình này sẽ có ở bản cập nhật sau.'**
  String get comingSoon;

  /// No description provided for @homeGuestTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn pháp luật cùng luật sư đã kiểm duyệt'**
  String get homeGuestTitle;

  /// No description provided for @homeGuestBody.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập để đặt lịch, tư vấn ngay và nhắn tin với luật sư.'**
  String get homeGuestBody;

  /// No description provided for @homeGreeting.
  ///
  /// In vi, this message translates to:
  /// **'Xin chào, {name}'**
  String homeGreeting(String name);

  /// No description provided for @signInPrompt.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập để xem mục này.'**
  String get signInPrompt;

  /// No description provided for @lawyerArea.
  ///
  /// In vi, this message translates to:
  /// **'Khu vực luật sư'**
  String get lawyerArea;

  /// No description provided for @roleClient.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng'**
  String get roleClient;

  /// No description provided for @roleLawyer.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư'**
  String get roleLawyer;

  /// No description provided for @retry.
  ///
  /// In vi, this message translates to:
  /// **'Thử lại'**
  String get retry;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) =>
      <String>['en', 'vi'].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'en':
      return AppLocalizationsEn();
    case 'vi':
      return AppLocalizationsVi();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
