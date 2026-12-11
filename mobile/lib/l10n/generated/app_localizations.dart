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
  /// **'Đăng nhập'**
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

  /// No description provided for @tabAssistant.
  ///
  /// In vi, this message translates to:
  /// **'Trợ lý AI'**
  String get tabAssistant;

  /// No description provided for @loadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được dữ liệu.'**
  String get loadError;

  /// No description provided for @seeAll.
  ///
  /// In vi, this message translates to:
  /// **'Xem tất cả'**
  String get seeAll;

  /// No description provided for @homeAllServices.
  ///
  /// In vi, this message translates to:
  /// **'Tất cả dịch vụ'**
  String get homeAllServices;

  /// No description provided for @allAreas.
  ///
  /// In vi, this message translates to:
  /// **'Tất cả lĩnh vực'**
  String get allAreas;

  /// No description provided for @allProvinces.
  ///
  /// In vi, this message translates to:
  /// **'Tất cả khu vực'**
  String get allProvinces;

  /// No description provided for @homeInstantTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn ngay'**
  String get homeInstantTitle;

  /// No description provided for @homeInstantBody.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đang trực tuyến'**
  String get homeInstantBody;

  /// No description provided for @homeBookTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch hẹn'**
  String get homeBookTitle;

  /// No description provided for @homeBookBody.
  ///
  /// In vi, this message translates to:
  /// **'Chọn luật sư và khung giờ'**
  String get homeBookBody;

  /// No description provided for @homeAiTitle.
  ///
  /// In vi, this message translates to:
  /// **'Hỏi Trợ lý AI'**
  String get homeAiTitle;

  /// No description provided for @homeAiBody.
  ///
  /// In vi, this message translates to:
  /// **'Trả lời ngay, có trích dẫn luật'**
  String get homeAiBody;

  /// No description provided for @homeLawyersTitle.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư được đánh giá cao'**
  String get homeLawyersTitle;

  /// No description provided for @lawyersEmptyArea.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có luật sư nào trong lĩnh vực này.'**
  String get lawyersEmptyArea;

  /// No description provided for @lawyersError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được danh sách luật sư.'**
  String get lawyersError;

  /// No description provided for @lawyersEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Không có luật sư phù hợp với bộ lọc.'**
  String get lawyersEmpty;

  /// No description provided for @lawyerSearchTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tìm luật sư'**
  String get lawyerSearchTitle;

  /// No description provided for @lawyerSearchPlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Tìm theo tên luật sư...'**
  String get lawyerSearchPlaceholder;

  /// No description provided for @lawyerResultCount.
  ///
  /// In vi, this message translates to:
  /// **'{count} luật sư'**
  String lawyerResultCount(int count);

  /// No description provided for @filters.
  ///
  /// In vi, this message translates to:
  /// **'Bộ lọc'**
  String get filters;

  /// No description provided for @filterArea.
  ///
  /// In vi, this message translates to:
  /// **'Lĩnh vực'**
  String get filterArea;

  /// No description provided for @filterProvince.
  ///
  /// In vi, this message translates to:
  /// **'Khu vực'**
  String get filterProvince;

  /// No description provided for @filterPrice.
  ///
  /// In vi, this message translates to:
  /// **'Chi phí'**
  String get filterPrice;

  /// No description provided for @filterRating.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá'**
  String get filterRating;

  /// No description provided for @clearFilters.
  ///
  /// In vi, this message translates to:
  /// **'Xoá bộ lọc'**
  String get clearFilters;

  /// No description provided for @applyFilters.
  ///
  /// In vi, this message translates to:
  /// **'Áp dụng'**
  String get applyFilters;

  /// No description provided for @priceUnder.
  ///
  /// In vi, this message translates to:
  /// **'Dưới {amount}'**
  String priceUnder(String amount);

  /// No description provided for @priceOver.
  ///
  /// In vi, this message translates to:
  /// **'Từ {amount} trở lên'**
  String priceOver(String amount);

  /// No description provided for @priceBetween.
  ///
  /// In vi, this message translates to:
  /// **'{min} – {max}'**
  String priceBetween(String min, String max);

  /// No description provided for @ratingAtLeast.
  ///
  /// In vi, this message translates to:
  /// **'Từ {n} sao'**
  String ratingAtLeast(String n);

  /// No description provided for @sortRating.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá cao nhất'**
  String get sortRating;

  /// No description provided for @sortReviews.
  ///
  /// In vi, this message translates to:
  /// **'Nhiều đánh giá nhất'**
  String get sortReviews;

  /// No description provided for @sortExperience.
  ///
  /// In vi, this message translates to:
  /// **'Nhiều kinh nghiệm nhất'**
  String get sortExperience;

  /// No description provided for @sortPriceAsc.
  ///
  /// In vi, this message translates to:
  /// **'Giá thấp đến cao'**
  String get sortPriceAsc;

  /// No description provided for @sortPriceDesc.
  ///
  /// In vi, this message translates to:
  /// **'Giá cao đến thấp'**
  String get sortPriceDesc;

  /// No description provided for @statusAvailableNow.
  ///
  /// In vi, this message translates to:
  /// **'Sẵn sàng tư vấn ngay'**
  String get statusAvailableNow;

  /// No description provided for @statusOnline.
  ///
  /// In vi, this message translates to:
  /// **'Đang trực tuyến'**
  String get statusOnline;

  /// No description provided for @statusBusy.
  ///
  /// In vi, this message translates to:
  /// **'Đang trong phiên tư vấn'**
  String get statusBusy;

  /// No description provided for @statusOffline.
  ///
  /// In vi, this message translates to:
  /// **'Ngoại tuyến'**
  String get statusOffline;

  /// No description provided for @lawyerPrefix.
  ///
  /// In vi, this message translates to:
  /// **'LS.'**
  String get lawyerPrefix;

  /// No description provided for @lawyerYears.
  ///
  /// In vi, this message translates to:
  /// **'{n} năm kinh nghiệm'**
  String lawyerYears(int n);

  /// No description provided for @lawyerReviewCount.
  ///
  /// In vi, this message translates to:
  /// **'({count} đánh giá)'**
  String lawyerReviewCount(int count);

  /// No description provided for @lawyerNoReviews.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có đánh giá'**
  String get lawyerNoReviews;

  /// No description provided for @lawyerPriceFrom.
  ///
  /// In vi, this message translates to:
  /// **'Từ {price}'**
  String lawyerPriceFrom(String price);

  /// No description provided for @lawyerNotFound.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ này không tồn tại hoặc luật sư đang tạm ngưng hoạt động.'**
  String get lawyerNotFound;

  /// No description provided for @completedSessions.
  ///
  /// In vi, this message translates to:
  /// **'{count} phiên tư vấn đã hoàn thành'**
  String completedSessions(int count);

  /// No description provided for @notAccepting.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đang tạm ngưng nhận yêu cầu mới.'**
  String get notAccepting;

  /// No description provided for @about.
  ///
  /// In vi, this message translates to:
  /// **'Giới thiệu'**
  String get about;

  /// No description provided for @practiceInfo.
  ///
  /// In vi, this message translates to:
  /// **'Thông tin hành nghề'**
  String get practiceInfo;

  /// No description provided for @barAssociation.
  ///
  /// In vi, this message translates to:
  /// **'Đoàn luật sư'**
  String get barAssociation;

  /// No description provided for @lawFirm.
  ///
  /// In vi, this message translates to:
  /// **'Tổ chức hành nghề'**
  String get lawFirm;

  /// No description provided for @province.
  ///
  /// In vi, this message translates to:
  /// **'Khu vực'**
  String get province;

  /// No description provided for @experience.
  ///
  /// In vi, this message translates to:
  /// **'Kinh nghiệm'**
  String get experience;

  /// No description provided for @yearsValue.
  ///
  /// In vi, this message translates to:
  /// **'{n} năm'**
  String yearsValue(int n);

  /// No description provided for @memberSince.
  ///
  /// In vi, this message translates to:
  /// **'Tham gia từ'**
  String get memberSince;

  /// No description provided for @verifiedNote.
  ///
  /// In vi, this message translates to:
  /// **'Chứng chỉ hành nghề và thẻ luật sư đã được LegalMateVN kiểm tra trước khi hồ sơ được hiển thị.'**
  String get verifiedNote;

  /// No description provided for @practiceAreas.
  ///
  /// In vi, this message translates to:
  /// **'Lĩnh vực chuyên môn'**
  String get practiceAreas;

  /// No description provided for @services.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ tư vấn & chi phí'**
  String get services;

  /// No description provided for @servicesEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư chưa mở dịch vụ tư vấn nào.'**
  String get servicesEmpty;

  /// No description provided for @consultationDetailTitle.
  ///
  /// In vi, this message translates to:
  /// **'Chi tiết lịch hẹn'**
  String get consultationDetailTitle;

  /// No description provided for @lawyerServicesTitle.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ tư vấn'**
  String get lawyerServicesTitle;

  /// No description provided for @lawyerScheduleTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lịch rảnh'**
  String get lawyerScheduleTitle;

  /// No description provided for @lawyerPracticeTitle.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ hành nghề'**
  String get lawyerPracticeTitle;

  /// No description provided for @lawyerPreviewTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xem trước trang công khai'**
  String get lawyerPreviewTitle;

  /// No description provided for @bookingModeScheduled.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch hẹn'**
  String get bookingModeScheduled;

  /// No description provided for @bookingModeInstant.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn ngay'**
  String get bookingModeInstant;

  /// No description provided for @bookingStepService.
  ///
  /// In vi, this message translates to:
  /// **'Chọn dịch vụ'**
  String get bookingStepService;

  /// No description provided for @bookingStepTime.
  ///
  /// In vi, this message translates to:
  /// **'Chọn ngày và giờ'**
  String get bookingStepTime;

  /// No description provided for @bookingStepProblem.
  ///
  /// In vi, this message translates to:
  /// **'Mô tả vấn đề của bạn'**
  String get bookingStepProblem;

  /// No description provided for @bookingProblemLabel.
  ///
  /// In vi, this message translates to:
  /// **'Vấn đề cần tư vấn'**
  String get bookingProblemLabel;

  /// No description provided for @bookingProblemHint.
  ///
  /// In vi, this message translates to:
  /// **'Tóm tắt sự việc, câu hỏi chính và giấy tờ bạn đang có để luật sư chuẩn bị trước.'**
  String get bookingProblemHint;

  /// No description provided for @bookingNoSlots.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư chưa còn giờ trống trong {days} ngày tới cho dịch vụ này.'**
  String bookingNoSlots(int days);

  /// No description provided for @bookingAvailabilityError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được lịch trống.'**
  String get bookingAvailabilityError;

  /// No description provided for @bookingNoScheduledServices.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư chưa có dịch vụ nhận đặt lịch.'**
  String get bookingNoScheduledServices;

  /// No description provided for @bookingNoInstantServices.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư chưa mở dịch vụ tư vấn ngay.'**
  String get bookingNoInstantServices;

  /// No description provided for @bookingInstantReady.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đang sẵn sàng và sẽ phản hồi trong vòng {minutes} phút.'**
  String bookingInstantReady(int minutes);

  /// No description provided for @bookingInstantUnavailable.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư hiện không sẵn sàng tư vấn ngay. Bạn có thể đặt lịch hẹn.'**
  String get bookingInstantUnavailable;

  /// No description provided for @bookingNotAccepting.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đang tạm ngưng nhận yêu cầu mới.'**
  String get bookingNotAccepting;

  /// No description provided for @bookingPrefilledAssistant.
  ///
  /// In vi, this message translates to:
  /// **'Trợ lý AI đã điền sẵn form theo cuộc trò chuyện. Bạn kiểm tra lại rồi bấm đặt.'**
  String get bookingPrefilledAssistant;

  /// No description provided for @bookingPrefilledRebook.
  ///
  /// In vi, this message translates to:
  /// **'Đã chọn sẵn gói dịch vụ và hình thức của phiên trước. Bạn chỉ cần chọn giờ rồi bấm đặt.'**
  String get bookingPrefilledRebook;

  /// No description provided for @bookingPrefillSlotGone.
  ///
  /// In vi, this message translates to:
  /// **'Giờ trợ lý AI chọn không còn trống, bạn chọn giờ khác nhé.'**
  String get bookingPrefillSlotGone;

  /// No description provided for @bookingSummaryService.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ'**
  String get bookingSummaryService;

  /// No description provided for @bookingSummaryTime.
  ///
  /// In vi, this message translates to:
  /// **'Thời gian'**
  String get bookingSummaryTime;

  /// No description provided for @bookingSummaryTimeNow.
  ///
  /// In vi, this message translates to:
  /// **'Ngay khi luật sư nhận'**
  String get bookingSummaryTimeNow;

  /// No description provided for @bookingSummaryChannel.
  ///
  /// In vi, this message translates to:
  /// **'Hình thức'**
  String get bookingSummaryChannel;

  /// No description provided for @bookingSummaryTotal.
  ///
  /// In vi, this message translates to:
  /// **'Tổng thanh toán'**
  String get bookingSummaryTotal;

  /// No description provided for @bookingChannelChat.
  ///
  /// In vi, this message translates to:
  /// **'Nhắn tin'**
  String get bookingChannelChat;

  /// No description provided for @bookingSubmitScheduled.
  ///
  /// In vi, this message translates to:
  /// **'Gửi yêu cầu đặt lịch'**
  String get bookingSubmitScheduled;

  /// No description provided for @bookingSubmitInstant.
  ///
  /// In vi, this message translates to:
  /// **'Gửi yêu cầu tư vấn ngay'**
  String get bookingSubmitInstant;

  /// No description provided for @bookingRulesTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lưu ý khi đặt lịch'**
  String get bookingRulesTitle;

  /// No description provided for @bookingRuleWallet.
  ///
  /// In vi, this message translates to:
  /// **'Thanh toán bằng ví LegalMateVN. Tiền được nền tảng giữ trung gian và chỉ chuyển cho luật sư khi phiên tư vấn hoàn thành.'**
  String get bookingRuleWallet;

  /// No description provided for @bookingRuleRespond.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư phản hồi trong {hours} giờ (tư vấn ngay: {minutes} phút). Bị từ chối hoặc quá hạn được hoàn 100%.'**
  String bookingRuleRespond(int hours, int minutes);

  /// No description provided for @bookingRuleCancel.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ trước giờ hẹn ít nhất {minutes} phút được hoàn 100%.'**
  String bookingRuleCancel(int minutes);

  /// No description provided for @bookingRuleSummary.
  ///
  /// In vi, this message translates to:
  /// **'Sau buổi tư vấn, luật sư gửi bạn bản tóm tắt, căn cứ pháp lý và khuyến nghị.'**
  String get bookingRuleSummary;

  /// No description provided for @bookingSignIn.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập để đặt lịch tư vấn với luật sư.'**
  String get bookingSignIn;

  /// No description provided for @bookingConfirmTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xác nhận đặt lịch'**
  String get bookingConfirmTitle;

  /// No description provided for @bookingConfirmInstantTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xác nhận yêu cầu tư vấn ngay'**
  String get bookingConfirmInstantTitle;

  /// No description provided for @bookingConfirmDescription.
  ///
  /// In vi, this message translates to:
  /// **'Kiểm tra lại thông tin trước khi gửi yêu cầu cho luật sư.'**
  String get bookingConfirmDescription;

  /// No description provided for @bookingLawyer.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư'**
  String get bookingLawyer;

  /// No description provided for @bookingBalance.
  ///
  /// In vi, this message translates to:
  /// **'Số dư ví'**
  String get bookingBalance;

  /// No description provided for @bookingBalanceAfter.
  ///
  /// In vi, this message translates to:
  /// **'Số dư sau khi đặt'**
  String get bookingBalanceAfter;

  /// No description provided for @bookingWalletError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được số dư ví.'**
  String get bookingWalletError;

  /// No description provided for @bookingInsufficient.
  ///
  /// In vi, this message translates to:
  /// **'Số dư ví chưa đủ, bạn cần thêm {amount}.'**
  String bookingInsufficient(String amount);

  /// No description provided for @bookingTopUp.
  ///
  /// In vi, this message translates to:
  /// **'Nạp tiền'**
  String get bookingTopUp;

  /// No description provided for @bookingHoldNotice.
  ///
  /// In vi, this message translates to:
  /// **'Số tiền được nền tảng giữ trung gian và hoàn 100% nếu luật sư từ chối hoặc không phản hồi kịp.'**
  String get bookingHoldNotice;

  /// No description provided for @bookingInstantHoldNotice.
  ///
  /// In vi, this message translates to:
  /// **'Số tiền sẽ được giữ lại cho tới khi buổi tư vấn kết thúc. Luật sư có {minutes} phút để nhận; nếu luật sư từ chối hoặc không nhận kịp, bạn được hoàn 100%.'**
  String bookingInstantHoldNotice(int minutes);

  /// No description provided for @bookingConfirm.
  ///
  /// In vi, this message translates to:
  /// **'Xác nhận và thanh toán'**
  String get bookingConfirm;

  /// No description provided for @bookingConfirmInstant.
  ///
  /// In vi, this message translates to:
  /// **'Gửi yêu cầu'**
  String get bookingConfirmInstant;

  /// No description provided for @bookingBack.
  ///
  /// In vi, this message translates to:
  /// **'Quay lại'**
  String get bookingBack;

  /// No description provided for @bookingError.
  ///
  /// In vi, this message translates to:
  /// **'Không gửi được yêu cầu, vui lòng thử lại.'**
  String get bookingError;

  /// No description provided for @bookingSuccessTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đã gửi yêu cầu đặt lịch'**
  String get bookingSuccessTitle;

  /// No description provided for @bookingSuccessBody.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư {lawyerName} sẽ xác nhận trước {respondBy}. {amount} đang được giữ trong ví và được hoàn 100% nếu yêu cầu bị từ chối hoặc quá hạn.'**
  String bookingSuccessBody(String lawyerName, String respondBy, String amount);

  /// No description provided for @bookingClose.
  ///
  /// In vi, this message translates to:
  /// **'Đóng'**
  String get bookingClose;

  /// No description provided for @bookingViewConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Xem lịch hẹn'**
  String get bookingViewConsultation;

  /// No description provided for @bookingDraftOpen.
  ///
  /// In vi, this message translates to:
  /// **'Mở form đặt lịch'**
  String get bookingDraftOpen;

  /// No description provided for @bookingDraftNote.
  ///
  /// In vi, this message translates to:
  /// **'Bạn kiểm tra lại rồi tự bấm đặt — tiền trong ví chỉ được giữ khi bạn xác nhận.'**
  String get bookingDraftNote;

  /// No description provided for @consultationStatusRequested.
  ///
  /// In vi, this message translates to:
  /// **'Chờ xác nhận'**
  String get consultationStatusRequested;

  /// No description provided for @consultationStatusConfirmed.
  ///
  /// In vi, this message translates to:
  /// **'Đã xác nhận'**
  String get consultationStatusConfirmed;

  /// No description provided for @consultationStatusInProgress.
  ///
  /// In vi, this message translates to:
  /// **'Đang diễn ra'**
  String get consultationStatusInProgress;

  /// No description provided for @consultationStatusAwaitingSummary.
  ///
  /// In vi, this message translates to:
  /// **'Chờ kết quả'**
  String get consultationStatusAwaitingSummary;

  /// No description provided for @consultationStatusRejected.
  ///
  /// In vi, this message translates to:
  /// **'Bị từ chối'**
  String get consultationStatusRejected;

  /// No description provided for @consultationStatusExpired.
  ///
  /// In vi, this message translates to:
  /// **'Quá hạn'**
  String get consultationStatusExpired;

  /// No description provided for @consultationStatusCancelled.
  ///
  /// In vi, this message translates to:
  /// **'Đã huỷ'**
  String get consultationStatusCancelled;

  /// No description provided for @consultationStatusCompleted.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn thành'**
  String get consultationStatusCompleted;

  /// No description provided for @consultationStatusDisputed.
  ///
  /// In vi, this message translates to:
  /// **'Đang khiếu nại'**
  String get consultationStatusDisputed;

  /// No description provided for @consultationDeletedAccount.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản đã xoá'**
  String get consultationDeletedAccount;

  /// No description provided for @consultationPaid.
  ///
  /// In vi, this message translates to:
  /// **'Đã thanh toán'**
  String get consultationPaid;

  /// No description provided for @consultationProblemTitle.
  ///
  /// In vi, this message translates to:
  /// **'Vấn đề cần tư vấn'**
  String get consultationProblemTitle;

  /// No description provided for @consultationSignIn.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập để xem lịch hẹn của bạn.'**
  String get consultationSignIn;

  /// No description provided for @consultationCancelUntil.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ được đến {time}, hoàn 100%.'**
  String consultationCancelUntil(String time);

  /// No description provided for @consultationCancelInstantHint.
  ///
  /// In vi, this message translates to:
  /// **'Bạn có thể rút lại yêu cầu trước khi luật sư nhận, tiền được hoàn 100%.'**
  String get consultationCancelInstantHint;

  /// No description provided for @consultationCancel.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lịch hẹn'**
  String get consultationCancel;

  /// No description provided for @consultationWithdraw.
  ///
  /// In vi, this message translates to:
  /// **'Rút lại yêu cầu'**
  String get consultationWithdraw;

  /// No description provided for @consultationCancelTitle.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lịch hẹn này?'**
  String get consultationCancelTitle;

  /// No description provided for @consultationWithdrawTitle.
  ///
  /// In vi, this message translates to:
  /// **'Rút lại yêu cầu tư vấn ngay?'**
  String get consultationWithdrawTitle;

  /// No description provided for @consultationCancelDescription.
  ///
  /// In vi, this message translates to:
  /// **'{amount} sẽ được hoàn vào ví của bạn ngay.'**
  String consultationCancelDescription(String amount);

  /// No description provided for @consultationReasonLabel.
  ///
  /// In vi, this message translates to:
  /// **'Lý do (không bắt buộc, luật sư sẽ thấy)'**
  String get consultationReasonLabel;

  /// No description provided for @consultationCancelError.
  ///
  /// In vi, this message translates to:
  /// **'Không thực hiện được, vui lòng thử lại.'**
  String get consultationCancelError;

  /// No description provided for @consultationRefunded.
  ///
  /// In vi, this message translates to:
  /// **'Đã hoàn {amount} vào ví của bạn.'**
  String consultationRefunded(String amount);

  /// No description provided for @consultationReason.
  ///
  /// In vi, this message translates to:
  /// **'Lý do: {reason}'**
  String consultationReason(String reason);

  /// No description provided for @consultationNoticeRequested.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ luật sư xác nhận trước {time}. Nếu luật sư từ chối hoặc không phản hồi kịp, bạn được hoàn 100%.'**
  String consultationNoticeRequested(String time);

  /// No description provided for @consultationNoticeInstantRequested.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ luật sư nhận yêu cầu tư vấn ngay. Còn'**
  String get consultationNoticeInstantRequested;

  /// No description provided for @consultationNoticeInstantRunningOut.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư chưa nhận kịp, hệ thống đang hoàn tiền cho bạn…'**
  String get consultationNoticeInstantRunningOut;

  /// No description provided for @consultationNoticeConfirmed.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đã xác nhận. Bạn sẽ nhận thông báo nhắc lịch trước giờ hẹn.'**
  String get consultationNoticeConfirmed;

  /// No description provided for @consultationNoticeInProgress.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn đang diễn ra. Sau buổi tư vấn, luật sư sẽ gửi bạn kết quả tư vấn.'**
  String get consultationNoticeInProgress;

  /// No description provided for @consultationNoticeAwaitingSummary.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn đã kết thúc và phòng tư vấn đã đóng. Luật sư sẽ gửi kết quả tư vấn cho bạn; số tiền vẫn được giữ cho tới khi đó.'**
  String get consultationNoticeAwaitingSummary;

  /// No description provided for @consultationNoticeLawyerNoShow.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư không có mặt trong buổi tư vấn nên lịch hẹn đã được huỷ.'**
  String get consultationNoticeLawyerNoShow;

  /// No description provided for @consultationAbsenceTitle.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư chưa có mặt'**
  String get consultationAbsenceTitle;

  /// No description provided for @consultationAbsenceWaiting.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư chưa nhắn tin hay gọi cho bạn. Nếu tới {time} luật sư vẫn chưa có mặt, bạn có thể huỷ lịch hẹn và được hoàn 100%.'**
  String consultationAbsenceWaiting(String time);

  /// No description provided for @consultationAbsenceCancellable.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư vẫn chưa nhắn tin hay gọi cho bạn. Bạn có thể huỷ lịch hẹn và được hoàn {amount} vào ví.'**
  String consultationAbsenceCancellable(String amount);

  /// No description provided for @consultationAbsenceCancel.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ và hoàn tiền'**
  String get consultationAbsenceCancel;

  /// No description provided for @consultationAbsenceConfirmTitle.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ vì luật sư không có mặt?'**
  String get consultationAbsenceConfirmTitle;

  /// No description provided for @consultationAbsenceConfirmMessage.
  ///
  /// In vi, this message translates to:
  /// **'Lịch hẹn sẽ bị huỷ, bạn được hoàn {amount} vào ví ngay, và đây được tính là một lần vắng mặt của luật sư.'**
  String consultationAbsenceConfirmMessage(String amount);

  /// No description provided for @consultationNoticeCompleted.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn đã hoàn thành lúc {time}.'**
  String consultationNoticeCompleted(String time);

  /// No description provided for @consultationNoticeDisputeRefunded.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại của bạn đã được chấp nhận, xem số tiền hoàn ở mục Báo cáo và khiếu nại.'**
  String get consultationNoticeDisputeRefunded;

  /// No description provided for @consultationNoticeRejected.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đã từ chối yêu cầu này.'**
  String get consultationNoticeRejected;

  /// No description provided for @consultationNoticeExpired.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư không phản hồi kịp nên yêu cầu đã tự huỷ.'**
  String get consultationNoticeExpired;

  /// No description provided for @consultationNoticeInstantExpired.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư không nhận yêu cầu kịp thời gian.'**
  String get consultationNoticeInstantExpired;

  /// No description provided for @consultationNoticeCancelledByYou.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đã huỷ lịch hẹn này.'**
  String get consultationNoticeCancelledByYou;

  /// No description provided for @consultationNoticeCancelledByLawyer.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đã huỷ lịch hẹn này.'**
  String get consultationNoticeCancelledByLawyer;

  /// No description provided for @consultationNoticeCancelledByAdmin.
  ///
  /// In vi, this message translates to:
  /// **'LegalMateVN đã huỷ lịch hẹn này.'**
  String get consultationNoticeCancelledByAdmin;

  /// No description provided for @consultationNoticeDisputed.
  ///
  /// In vi, this message translates to:
  /// **'Lịch hẹn đang được xử lý khiếu nại.'**
  String get consultationNoticeDisputed;

  /// No description provided for @consultationFindAnother.
  ///
  /// In vi, this message translates to:
  /// **'Tìm luật sư khác đang sẵn sàng'**
  String get consultationFindAnother;

  /// No description provided for @consultationsTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lịch hẹn của tôi'**
  String get consultationsTitle;

  /// No description provided for @consultationsTabUpcoming.
  ///
  /// In vi, this message translates to:
  /// **'Sắp tới'**
  String get consultationsTabUpcoming;

  /// No description provided for @consultationsTabPast.
  ///
  /// In vi, this message translates to:
  /// **'Đã qua'**
  String get consultationsTabPast;

  /// No description provided for @consultationsEmptyUpcoming.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa có lịch hẹn nào sắp tới.'**
  String get consultationsEmptyUpcoming;

  /// No description provided for @consultationsEmptyPast.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có lịch hẹn nào đã qua.'**
  String get consultationsEmptyPast;

  /// No description provided for @consultationsBookCta.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch mới'**
  String get consultationsBookCta;

  /// No description provided for @consultationsLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được lịch hẹn.'**
  String get consultationsLoadError;

  /// No description provided for @consultationsWaitingUntil.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư xác nhận trước {time}'**
  String consultationsWaitingUntil(String time);

  /// No description provided for @consultationChatHint.
  ///
  /// In vi, this message translates to:
  /// **'Tin nhắn của phiên này nằm trong hộp thư, mở ra để trao đổi với nhau.'**
  String get consultationChatHint;

  /// No description provided for @consultationChatOpen.
  ///
  /// In vi, this message translates to:
  /// **'Mở tin nhắn'**
  String get consultationChatOpen;

  /// No description provided for @consultationCallOpen.
  ///
  /// In vi, this message translates to:
  /// **'Gọi luật sư'**
  String get consultationCallOpen;

  /// No description provided for @consultationOutcomeTitle.
  ///
  /// In vi, this message translates to:
  /// **'Kết quả tư vấn'**
  String get consultationOutcomeTitle;

  /// No description provided for @consultationOutcomeSummary.
  ///
  /// In vi, this message translates to:
  /// **'Tóm tắt buổi tư vấn'**
  String get consultationOutcomeSummary;

  /// No description provided for @consultationOutcomeLegalBasis.
  ///
  /// In vi, this message translates to:
  /// **'Căn cứ pháp lý'**
  String get consultationOutcomeLegalBasis;

  /// No description provided for @consultationOutcomeRecommendations.
  ///
  /// In vi, this message translates to:
  /// **'Khuyến nghị'**
  String get consultationOutcomeRecommendations;

  /// No description provided for @consultationRebookTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn tiếp với luật sư này'**
  String get consultationRebookTitle;

  /// No description provided for @consultationRebookHint.
  ///
  /// In vi, this message translates to:
  /// **'Phiên đã kết thúc nên phòng chat chỉ còn để đọc lại. Muốn nhắn tin hay gọi điện tiếp thì đặt một lịch mới với luật sư này.'**
  String get consultationRebookHint;

  /// No description provided for @consultationRebookCta.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch tiếp'**
  String get consultationRebookCta;

  /// No description provided for @consultationRebookUnavailable.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư này hiện không nhận yêu cầu tư vấn mới. Bạn có thể tìm luật sư khác cùng lĩnh vực.'**
  String get consultationRebookUnavailable;

  /// No description provided for @consultationRebookNoService.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư này hiện chưa mở gói dịch vụ nào để đặt. Bạn có thể tìm luật sư khác cùng lĩnh vực.'**
  String get consultationRebookNoService;

  /// No description provided for @consultationReviewTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá buổi tư vấn'**
  String get consultationReviewTitle;

  /// No description provided for @consultationReviewPrompt.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá của bạn giúp người khác chọn đúng luật sư.'**
  String get consultationReviewPrompt;

  /// No description provided for @consultationReviewYours.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá của bạn'**
  String get consultationReviewYours;

  /// No description provided for @consultationReviewRatingRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng chọn số sao'**
  String get consultationReviewRatingRequired;

  /// No description provided for @consultationReviewCommentLabel.
  ///
  /// In vi, this message translates to:
  /// **'Nhận xét (không bắt buộc)'**
  String get consultationReviewCommentLabel;

  /// No description provided for @consultationReviewCommentHint.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư tư vấn có rõ ràng, đúng trọng tâm không?'**
  String get consultationReviewCommentHint;

  /// No description provided for @consultationReviewAnonymous.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá ẩn danh'**
  String get consultationReviewAnonymous;

  /// No description provided for @consultationReviewAnonymousHint.
  ///
  /// In vi, this message translates to:
  /// **'Tên của bạn không hiện trên trang luật sư. Luật sư vẫn biết đánh giá này của buổi tư vấn nào.'**
  String get consultationReviewAnonymousHint;

  /// No description provided for @consultationReviewAnonymousBadge.
  ///
  /// In vi, this message translates to:
  /// **'Ẩn danh'**
  String get consultationReviewAnonymousBadge;

  /// No description provided for @consultationReviewHidden.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá đã bị quản trị viên ẩn khỏi trang luật sư.'**
  String get consultationReviewHidden;

  /// No description provided for @consultationReviewSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi đánh giá'**
  String get consultationReviewSubmit;

  /// No description provided for @consultationReviewSave.
  ///
  /// In vi, this message translates to:
  /// **'Lưu thay đổi'**
  String get consultationReviewSave;

  /// No description provided for @consultationReviewEdit.
  ///
  /// In vi, this message translates to:
  /// **'Sửa'**
  String get consultationReviewEdit;

  /// No description provided for @consultationReportsTitle.
  ///
  /// In vi, this message translates to:
  /// **'Báo cáo và khiếu nại'**
  String get consultationReportsTitle;

  /// No description provided for @consultationDisputeHint.
  ///
  /// In vi, this message translates to:
  /// **'Nếu buổi tư vấn không như cam kết, bạn có thể khiếu nại đến {time}. Thu nhập của luật sư được giữ lại cho đến khi quản trị viên xử lý.'**
  String consultationDisputeHint(String time);

  /// No description provided for @consultationReportOpen.
  ///
  /// In vi, this message translates to:
  /// **'Báo cáo luật sư'**
  String get consultationReportOpen;

  /// No description provided for @consultationDisputeOpen.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại, yêu cầu hoàn tiền'**
  String get consultationDisputeOpen;

  /// No description provided for @consultationReportTitle.
  ///
  /// In vi, this message translates to:
  /// **'Báo cáo luật sư'**
  String get consultationReportTitle;

  /// No description provided for @consultationReportDescription.
  ///
  /// In vi, this message translates to:
  /// **'Quản trị viên sẽ xem xét và phản hồi bạn. Luật sư không thấy báo cáo này.'**
  String get consultationReportDescription;

  /// No description provided for @consultationDisputeTitle.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại buổi tư vấn'**
  String get consultationDisputeTitle;

  /// No description provided for @consultationDisputeDescription.
  ///
  /// In vi, this message translates to:
  /// **'Quản trị viên sẽ xem xét và có thể hoàn một phần hoặc toàn bộ {amount}. Luật sư sẽ thấy nội dung khiếu nại.'**
  String consultationDisputeDescription(String amount);

  /// No description provided for @consultationReportCategoryLabel.
  ///
  /// In vi, this message translates to:
  /// **'Vấn đề'**
  String get consultationReportCategoryLabel;

  /// No description provided for @consultationReportCategoryRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng chọn vấn đề'**
  String get consultationReportCategoryRequired;

  /// No description provided for @consultationReportDetailsLabel.
  ///
  /// In vi, this message translates to:
  /// **'Mô tả cụ thể'**
  String get consultationReportDetailsLabel;

  /// No description provided for @consultationDisputeLabel.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn chưa đạt ở điểm nào?'**
  String get consultationDisputeLabel;

  /// No description provided for @consultationReportTooShort.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng mô tả ít nhất {min} ký tự'**
  String consultationReportTooShort(int min);

  /// No description provided for @consultationReportSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi báo cáo'**
  String get consultationReportSubmit;

  /// No description provided for @consultationDisputeSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi khiếu nại'**
  String get consultationDisputeSubmit;

  /// No description provided for @consultationReportAdminAnswer.
  ///
  /// In vi, this message translates to:
  /// **'Phản hồi của quản trị viên'**
  String get consultationReportAdminAnswer;

  /// No description provided for @consultationReportRefunded.
  ///
  /// In vi, this message translates to:
  /// **'Đã hoàn {amount} cho bạn'**
  String consultationReportRefunded(String amount);

  /// No description provided for @consultationReportCategoryMisconduct.
  ///
  /// In vi, this message translates to:
  /// **'Vi phạm, thái độ'**
  String get consultationReportCategoryMisconduct;

  /// No description provided for @consultationReportCategoryQuality.
  ///
  /// In vi, this message translates to:
  /// **'Chất lượng tư vấn'**
  String get consultationReportCategoryQuality;

  /// No description provided for @consultationReportCategoryDispute.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại, yêu cầu hoàn tiền'**
  String get consultationReportCategoryDispute;

  /// No description provided for @consultationReportCategoryOther.
  ///
  /// In vi, this message translates to:
  /// **'Khác'**
  String get consultationReportCategoryOther;

  /// No description provided for @consultationReportStatusOpen.
  ///
  /// In vi, this message translates to:
  /// **'Chờ xử lý'**
  String get consultationReportStatusOpen;

  /// No description provided for @consultationReportStatusReviewing.
  ///
  /// In vi, this message translates to:
  /// **'Đang xem xét'**
  String get consultationReportStatusReviewing;

  /// No description provided for @consultationReportStatusResolved.
  ///
  /// In vi, this message translates to:
  /// **'Đã xử lý'**
  String get consultationReportStatusResolved;

  /// No description provided for @consultationReportStatusDismissed.
  ///
  /// In vi, this message translates to:
  /// **'Bác bỏ'**
  String get consultationReportStatusDismissed;

  /// No description provided for @consultationDisputeSectionTitle.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại hoàn tiền'**
  String get consultationDisputeSectionTitle;

  /// No description provided for @consultationDisputeClosed.
  ///
  /// In vi, this message translates to:
  /// **'Đã hết hạn khiếu nại cho buổi tư vấn này.'**
  String get consultationDisputeClosed;

  /// No description provided for @consultationReportHint.
  ///
  /// In vi, this message translates to:
  /// **'Báo vi phạm, thái độ hoặc chất lượng tư vấn của luật sư. Quản trị viên xem xét, luật sư không thấy báo cáo này.'**
  String get consultationReportHint;

  /// No description provided for @consultationsTabInProgress.
  ///
  /// In vi, this message translates to:
  /// **'Đang diễn ra'**
  String get consultationsTabInProgress;

  /// No description provided for @consultationsEmptyInProgress.
  ///
  /// In vi, this message translates to:
  /// **'Không có buổi tư vấn nào đang diễn ra.'**
  String get consultationsEmptyInProgress;

  /// No description provided for @consultationsTabAwaitingSummary.
  ///
  /// In vi, this message translates to:
  /// **'Chờ kết quả'**
  String get consultationsTabAwaitingSummary;

  /// No description provided for @consultationsEmptyAwaitingSummary.
  ///
  /// In vi, this message translates to:
  /// **'Không có buổi tư vấn nào đang chờ luật sư gửi kết quả.'**
  String get consultationsEmptyAwaitingSummary;

  /// No description provided for @lawyerAvailableNow.
  ///
  /// In vi, this message translates to:
  /// **'Sẵn sàng tư vấn ngay'**
  String get lawyerAvailableNow;

  /// No description provided for @lawyerAvailableNowHint.
  ///
  /// In vi, this message translates to:
  /// **'Bật để khách có thể yêu cầu tư vấn ngay với bạn.'**
  String get lawyerAvailableNowHint;

  /// No description provided for @lawyerAvailableNowOffline.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đang offline. Kéo xuống để làm mới hoặc mở lại ứng dụng để kết nối.'**
  String get lawyerAvailableNowOffline;

  /// No description provided for @lawyerAvailableNowFailed.
  ///
  /// In vi, this message translates to:
  /// **'Không đổi được trạng thái. Vui lòng thử lại.'**
  String get lawyerAvailableNowFailed;

  /// No description provided for @lawyerTodoTitle.
  ///
  /// In vi, this message translates to:
  /// **'Việc cần làm'**
  String get lawyerTodoTitle;

  /// No description provided for @lawyerTodoEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Không có việc nào đang chờ bạn.'**
  String get lawyerTodoEmpty;

  /// No description provided for @lawyerTodoRequests.
  ///
  /// In vi, this message translates to:
  /// **'{count} yêu cầu chờ bạn trả lời'**
  String lawyerTodoRequests(int count);

  /// No description provided for @lawyerTodoOutcome.
  ///
  /// In vi, this message translates to:
  /// **'{count} phiên đã kết thúc đang chờ bạn gửi kết quả'**
  String lawyerTodoOutcome(int count);

  /// No description provided for @lawyerTodoUpcoming.
  ///
  /// In vi, this message translates to:
  /// **'{count} buổi tư vấn đã nhận'**
  String lawyerTodoUpcoming(int count);

  /// No description provided for @lawyerTodoNext.
  ///
  /// In vi, this message translates to:
  /// **'Tiếp theo'**
  String get lawyerTodoNext;

  /// No description provided for @lawyerTodoLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được việc cần làm.'**
  String get lawyerTodoLoadError;

  /// No description provided for @lawyerEarningsAvailable.
  ///
  /// In vi, this message translates to:
  /// **'Rút được'**
  String get lawyerEarningsAvailable;

  /// No description provided for @lawyerEarningsPending.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ'**
  String get lawyerEarningsPending;

  /// No description provided for @lawyerEarningsPendingNext.
  ///
  /// In vi, this message translates to:
  /// **'Khoản gần nhất về ví {date}.'**
  String lawyerEarningsPendingNext(String date);

  /// No description provided for @lawyerEarningsUpcoming.
  ///
  /// In vi, this message translates to:
  /// **'{count} phiên đang diễn ra sẽ mang lại {amount} nếu hoàn thành. Tiền này đang giữ hộ, chưa phải của bạn.'**
  String lawyerEarningsUpcoming(int count, String amount);

  /// No description provided for @lawyerConsultationsTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lịch hẹn'**
  String get lawyerConsultationsTitle;

  /// No description provided for @lawyerConsultationsTabRequests.
  ///
  /// In vi, this message translates to:
  /// **'Yêu cầu mới'**
  String get lawyerConsultationsTabRequests;

  /// No description provided for @lawyerConsultationsEmptyRequests.
  ///
  /// In vi, this message translates to:
  /// **'Không có yêu cầu nào đang chờ bạn trả lời.'**
  String get lawyerConsultationsEmptyRequests;

  /// No description provided for @lawyerConsultationsEmptyUpcoming.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có buổi tư vấn nào sắp tới.'**
  String get lawyerConsultationsEmptyUpcoming;

  /// No description provided for @lawyerConsultationsEmptyInProgress.
  ///
  /// In vi, this message translates to:
  /// **'Không có buổi tư vấn nào đang diễn ra.'**
  String get lawyerConsultationsEmptyInProgress;

  /// No description provided for @lawyerConsultationsTabAwaitingSummary.
  ///
  /// In vi, this message translates to:
  /// **'Chờ gửi kết quả'**
  String get lawyerConsultationsTabAwaitingSummary;

  /// No description provided for @lawyerConsultationsEmptyAwaitingSummary.
  ///
  /// In vi, this message translates to:
  /// **'Không có buổi tư vấn nào đang chờ bạn gửi kết quả.'**
  String get lawyerConsultationsEmptyAwaitingSummary;

  /// No description provided for @lawyerConsultationsEmptyPast.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có buổi tư vấn nào đã qua.'**
  String get lawyerConsultationsEmptyPast;

  /// No description provided for @lawyerConsultationsAnswerBy.
  ///
  /// In vi, this message translates to:
  /// **'Trả lời trước {time}'**
  String lawyerConsultationsAnswerBy(String time);

  /// No description provided for @lawyerConsultationEarning.
  ///
  /// In vi, this message translates to:
  /// **'Bạn nhận'**
  String get lawyerConsultationEarning;

  /// No description provided for @lawyerConsultationClient.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng'**
  String get lawyerConsultationClient;

  /// No description provided for @lawyerConsultationClientPays.
  ///
  /// In vi, this message translates to:
  /// **'Khách trả'**
  String get lawyerConsultationClientPays;

  /// No description provided for @lawyerConsultationPlatformFee.
  ///
  /// In vi, this message translates to:
  /// **'Phí nền tảng'**
  String get lawyerConsultationPlatformFee;

  /// No description provided for @lawyerConsultationAccept.
  ///
  /// In vi, this message translates to:
  /// **'Nhận lịch'**
  String get lawyerConsultationAccept;

  /// No description provided for @lawyerConsultationReject.
  ///
  /// In vi, this message translates to:
  /// **'Từ chối'**
  String get lawyerConsultationReject;

  /// No description provided for @lawyerConsultationCancel.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lịch'**
  String get lawyerConsultationCancel;

  /// No description provided for @lawyerConsultationRejectTitle.
  ///
  /// In vi, this message translates to:
  /// **'Từ chối yêu cầu này?'**
  String get lawyerConsultationRejectTitle;

  /// No description provided for @lawyerConsultationRejectDescription.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng được hoàn 100% ngay.'**
  String get lawyerConsultationRejectDescription;

  /// No description provided for @lawyerConsultationCancelTitle.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lịch đã nhận?'**
  String get lawyerConsultationCancelTitle;

  /// No description provided for @lawyerConsultationCancelDescription.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng được hoàn 100% và lần huỷ này được tính vào hồ sơ của bạn.'**
  String get lawyerConsultationCancelDescription;

  /// No description provided for @lawyerConsultationReasonOptional.
  ///
  /// In vi, this message translates to:
  /// **'Lý do (không bắt buộc, khách hàng sẽ thấy)'**
  String get lawyerConsultationReasonOptional;

  /// No description provided for @lawyerConsultationReasonRequired.
  ///
  /// In vi, this message translates to:
  /// **'Lý do (khách hàng sẽ thấy)'**
  String get lawyerConsultationReasonRequired;

  /// No description provided for @lawyerConsultationReasonMissing.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng cho khách hàng biết lý do'**
  String get lawyerConsultationReasonMissing;

  /// No description provided for @lawyerConsultationActionError.
  ///
  /// In vi, this message translates to:
  /// **'Không thực hiện được, vui lòng thử lại.'**
  String get lawyerConsultationActionError;

  /// No description provided for @lawyerOutcomeOpen.
  ///
  /// In vi, this message translates to:
  /// **'Gửi kết quả tư vấn'**
  String get lawyerOutcomeOpen;

  /// No description provided for @lawyerOutcomeDescription.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng sẽ lưu lại kết quả này. Gửi xong, phiên tư vấn hoàn thành và thu nhập chuyển vào số dư chờ của bạn.'**
  String get lawyerOutcomeDescription;

  /// No description provided for @lawyerOutcomeSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi và hoàn thành'**
  String get lawyerOutcomeSubmit;

  /// No description provided for @lawyerOutcomeIncomplete.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng điền đủ ba mục.'**
  String get lawyerOutcomeIncomplete;

  /// No description provided for @lawyerOutcomeSummaryHint.
  ///
  /// In vi, this message translates to:
  /// **'Những gì đã trao đổi và kết luận chính.'**
  String get lawyerOutcomeSummaryHint;

  /// No description provided for @lawyerOutcomeLegalBasisHint.
  ///
  /// In vi, this message translates to:
  /// **'Văn bản, điều khoản pháp luật áp dụng.'**
  String get lawyerOutcomeLegalBasisHint;

  /// No description provided for @lawyerOutcomeRecommendationsHint.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng nên làm gì tiếp theo.'**
  String get lawyerOutcomeRecommendationsHint;

  /// No description provided for @lawyerNoticeRequested.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng đang chờ bạn xác nhận trước {time}. Quá hạn, yêu cầu tự huỷ và khách được hoàn tiền.'**
  String lawyerNoticeRequested(String time);

  /// No description provided for @lawyerNoticeInstantRequested.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng đang chờ bạn nhận yêu cầu tư vấn ngay. Còn'**
  String get lawyerNoticeInstantRequested;

  /// No description provided for @lawyerNoticeConfirmed.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đã nhận lịch. Phiên tư vấn tự bắt đầu đúng giờ hẹn; hai bên nhận nhắc lịch trước đó.'**
  String get lawyerNoticeConfirmed;

  /// No description provided for @lawyerNoticeInProgress.
  ///
  /// In vi, this message translates to:
  /// **'Phiên đang diễn ra. Trao đổi với khách trong phòng tin nhắn; sau buổi tư vấn, gửi kết quả tư vấn để hoàn thành phiên.'**
  String get lawyerNoticeInProgress;

  /// No description provided for @lawyerNoticeOverdue.
  ///
  /// In vi, this message translates to:
  /// **'Đã hết giờ tư vấn. Gửi kết quả tư vấn để hoàn thành phiên và nhận thu nhập.'**
  String get lawyerNoticeOverdue;

  /// No description provided for @lawyerNoticeReleased.
  ///
  /// In vi, this message translates to:
  /// **'Đã hoàn thành. {amount} đang chờ đến {time} rồi chuyển vào số dư rút được.'**
  String lawyerNoticeReleased(String amount, String time);

  /// No description provided for @lawyerNoticeSettled.
  ///
  /// In vi, this message translates to:
  /// **'Đã hoàn thành. {amount} đã chuyển vào số dư rút được.'**
  String lawyerNoticeSettled(String amount);

  /// No description provided for @lawyerNoticeFullyRefunded.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại được chấp nhận: hoàn toàn bộ cho khách hàng, bạn không nhận thu nhập phiên này.'**
  String get lawyerNoticeFullyRefunded;

  /// No description provided for @lawyerNoticePartlyRefunded.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại được chấp nhận một phần: hoàn {refund} cho khách hàng, phần thu nhập còn lại đã chuyển vào số dư rút được.'**
  String lawyerNoticePartlyRefunded(String refund);

  /// No description provided for @lawyerNoticeRejected.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đã từ chối yêu cầu này. Khách hàng đã được hoàn tiền.'**
  String get lawyerNoticeRejected;

  /// No description provided for @lawyerNoticeExpired.
  ///
  /// In vi, this message translates to:
  /// **'Yêu cầu đã tự huỷ vì không được trả lời kịp. Khách hàng đã được hoàn tiền.'**
  String get lawyerNoticeExpired;

  /// No description provided for @lawyerNoticeCancelledByYou.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đã huỷ lịch hẹn này. Khách hàng đã được hoàn tiền.'**
  String get lawyerNoticeCancelledByYou;

  /// No description provided for @lawyerNoticeCancelledByClient.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng đã huỷ lịch hẹn này.'**
  String get lawyerNoticeCancelledByClient;

  /// No description provided for @lawyerNoticeNoShow.
  ///
  /// In vi, this message translates to:
  /// **'Lịch hẹn bị huỷ vì bạn không nhắn tin hay gọi cho khách trong buổi tư vấn. Khách hàng đã được hoàn tiền và lần vắng mặt được ghi vào hồ sơ.'**
  String get lawyerNoticeNoShow;

  /// No description provided for @lawyerNoticeCancelledByAdmin.
  ///
  /// In vi, this message translates to:
  /// **'LegalMateVN đã huỷ lịch hẹn này. Khách hàng đã được hoàn tiền.'**
  String get lawyerNoticeCancelledByAdmin;

  /// No description provided for @lawyerNoticeDisputed.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng đang khiếu nại phiên này.'**
  String get lawyerNoticeDisputed;

  /// No description provided for @lawyerDisputeTitle.
  ///
  /// In vi, this message translates to:
  /// **'Khiếu nại của khách hàng'**
  String get lawyerDisputeTitle;

  /// No description provided for @lawyerClientReviewTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá của khách hàng'**
  String get lawyerClientReviewTitle;

  /// No description provided for @lawyerInstantTitle.
  ///
  /// In vi, this message translates to:
  /// **'Có yêu cầu tư vấn ngay'**
  String get lawyerInstantTitle;

  /// No description provided for @lawyerInstantDescription.
  ///
  /// In vi, this message translates to:
  /// **'{name} muốn được tư vấn ngay. Còn'**
  String lawyerInstantDescription(String name);

  /// No description provided for @lawyerInstantTimeUp.
  ///
  /// In vi, this message translates to:
  /// **'đã hết giờ nhận'**
  String get lawyerInstantTimeUp;

  /// No description provided for @lawyerInstantLater.
  ///
  /// In vi, this message translates to:
  /// **'Để sau'**
  String get lawyerInstantLater;

  /// No description provided for @lawyerInstantAccept.
  ///
  /// In vi, this message translates to:
  /// **'Nhận và bắt đầu'**
  String get lawyerInstantAccept;

  /// No description provided for @lawyerConsultationCallClient.
  ///
  /// In vi, this message translates to:
  /// **'Gọi khách'**
  String get lawyerConsultationCallClient;

  /// No description provided for @lawyerConsultationProblemTitle.
  ///
  /// In vi, this message translates to:
  /// **'Vấn đề cần tư vấn'**
  String get lawyerConsultationProblemTitle;

  /// No description provided for @lawyerServicesSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Các gói tư vấn khách hàng chọn khi đặt lịch trên trang hồ sơ của bạn.'**
  String get lawyerServicesSubtitle;

  /// No description provided for @lawyerServicesLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được danh sách dịch vụ.'**
  String get lawyerServicesLoadError;

  /// No description provided for @lawyerServicesNotListed.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ chưa được duyệt nên khách hàng chưa thấy dịch vụ của bạn. Bạn vẫn có thể chuẩn bị trước.'**
  String get lawyerServicesNotListed;

  /// No description provided for @lawyerServicesRules.
  ///
  /// In vi, this message translates to:
  /// **'Giá từ {min} đến {max}, thời lượng theo bước {step} phút. Nền tảng thu phí {fee}% trên mỗi phiên.'**
  String lawyerServicesRules(String min, String max, int step, String fee);

  /// No description provided for @lawyerServicesAdd.
  ///
  /// In vi, this message translates to:
  /// **'Thêm dịch vụ'**
  String get lawyerServicesAdd;

  /// No description provided for @lawyerServicesEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa có dịch vụ nào. Thêm ít nhất một dịch vụ để khách hàng đặt lịch được.'**
  String get lawyerServicesEmpty;

  /// No description provided for @lawyerServicesNoAreas.
  ///
  /// In vi, this message translates to:
  /// **'Hãy chọn lĩnh vực hành nghề trong Hồ sơ hành nghề trước khi thêm dịch vụ.'**
  String get lawyerServicesNoAreas;

  /// No description provided for @lawyerServicesInactive.
  ///
  /// In vi, this message translates to:
  /// **'Đã tắt'**
  String get lawyerServicesInactive;

  /// No description provided for @lawyerServicesToggle.
  ///
  /// In vi, this message translates to:
  /// **'Nhận đặt dịch vụ này'**
  String get lawyerServicesToggle;

  /// No description provided for @lawyerServicesToggleError.
  ///
  /// In vi, this message translates to:
  /// **'Không đổi được trạng thái dịch vụ.'**
  String get lawyerServicesToggleError;

  /// No description provided for @lawyerServiceAddTitle.
  ///
  /// In vi, this message translates to:
  /// **'Thêm dịch vụ'**
  String get lawyerServiceAddTitle;

  /// No description provided for @lawyerServiceEditTitle.
  ///
  /// In vi, this message translates to:
  /// **'Sửa dịch vụ'**
  String get lawyerServiceEditTitle;

  /// No description provided for @lawyerServiceFormHint.
  ///
  /// In vi, this message translates to:
  /// **'Tên và giá được chốt vào từng lượt đặt, nên sửa sau này không ảnh hưởng các lịch đã đặt.'**
  String get lawyerServiceFormHint;

  /// No description provided for @lawyerServiceName.
  ///
  /// In vi, this message translates to:
  /// **'Tên dịch vụ'**
  String get lawyerServiceName;

  /// No description provided for @lawyerServiceNameHint.
  ///
  /// In vi, this message translates to:
  /// **'VD: Tư vấn tranh chấp đất đai'**
  String get lawyerServiceNameHint;

  /// No description provided for @lawyerServiceArea.
  ///
  /// In vi, this message translates to:
  /// **'Lĩnh vực'**
  String get lawyerServiceArea;

  /// No description provided for @lawyerServiceChannel.
  ///
  /// In vi, this message translates to:
  /// **'Hình thức'**
  String get lawyerServiceChannel;

  /// No description provided for @lawyerServiceCall.
  ///
  /// In vi, this message translates to:
  /// **'Cho phép gọi điện'**
  String get lawyerServiceCall;

  /// No description provided for @lawyerServiceCallHint.
  ///
  /// In vi, this message translates to:
  /// **'Khách luôn nhắn tin được; bật mục này thì họ có thể chọn gọi điện khi đặt lịch.'**
  String get lawyerServiceCallHint;

  /// No description provided for @lawyerServiceDuration.
  ///
  /// In vi, this message translates to:
  /// **'Thời lượng'**
  String get lawyerServiceDuration;

  /// No description provided for @lawyerServicePrice.
  ///
  /// In vi, this message translates to:
  /// **'Giá (VNĐ)'**
  String get lawyerServicePrice;

  /// No description provided for @lawyerServicePriceHint.
  ///
  /// In vi, this message translates to:
  /// **'Từ {min} đến {max}'**
  String lawyerServicePriceHint(String min, String max);

  /// No description provided for @lawyerServiceModes.
  ///
  /// In vi, this message translates to:
  /// **'Cách khách đặt'**
  String get lawyerServiceModes;

  /// No description provided for @lawyerServiceScheduled.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch hẹn'**
  String get lawyerServiceScheduled;

  /// No description provided for @lawyerServiceScheduledHint.
  ///
  /// In vi, this message translates to:
  /// **'Khách chọn giờ trong lịch rảnh của bạn'**
  String get lawyerServiceScheduledHint;

  /// No description provided for @lawyerServiceInstant.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn ngay'**
  String get lawyerServiceInstant;

  /// No description provided for @lawyerServiceInstantHint.
  ///
  /// In vi, this message translates to:
  /// **'Khách gửi yêu cầu khi bạn bật Sẵn sàng tư vấn ngay'**
  String get lawyerServiceInstantHint;

  /// No description provided for @lawyerServiceDescription.
  ///
  /// In vi, this message translates to:
  /// **'Mô tả (không bắt buộc)'**
  String get lawyerServiceDescription;

  /// No description provided for @lawyerServiceDescriptionHint.
  ///
  /// In vi, this message translates to:
  /// **'Nội dung tư vấn, giấy tờ khách nên chuẩn bị...'**
  String get lawyerServiceDescriptionHint;

  /// No description provided for @lawyerServiceSave.
  ///
  /// In vi, this message translates to:
  /// **'Lưu dịch vụ'**
  String get lawyerServiceSave;

  /// No description provided for @lawyerServiceRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng nhập tên dịch vụ, chọn lĩnh vực và nhập giá.'**
  String get lawyerServiceRequired;

  /// No description provided for @lawyerServiceModeError.
  ///
  /// In vi, this message translates to:
  /// **'Chọn ít nhất một cách đặt.'**
  String get lawyerServiceModeError;

  /// No description provided for @lawyerServicePriceError.
  ///
  /// In vi, this message translates to:
  /// **'Giá phải từ {min} đến {max}.'**
  String lawyerServicePriceError(String min, String max);

  /// No description provided for @lawyerServiceSaveError.
  ///
  /// In vi, this message translates to:
  /// **'Không lưu được dịch vụ, vui lòng thử lại.'**
  String get lawyerServiceSaveError;

  /// No description provided for @lawyerServiceEdit.
  ///
  /// In vi, this message translates to:
  /// **'Sửa'**
  String get lawyerServiceEdit;

  /// No description provided for @lawyerServiceDelete.
  ///
  /// In vi, this message translates to:
  /// **'Xoá'**
  String get lawyerServiceDelete;

  /// No description provided for @lawyerServiceDeleteTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xoá dịch vụ này?'**
  String get lawyerServiceDeleteTitle;

  /// No description provided for @lawyerServiceDeleteBody.
  ///
  /// In vi, this message translates to:
  /// **'{name}. Chỉ xoá được dịch vụ chưa có ai đặt. Dịch vụ đã có lượt đặt thì hãy tắt để khách không đặt thêm.'**
  String lawyerServiceDeleteBody(String name);

  /// No description provided for @lawyerServiceDeleteConfirm.
  ///
  /// In vi, this message translates to:
  /// **'Xoá dịch vụ'**
  String get lawyerServiceDeleteConfirm;

  /// No description provided for @lawyerServiceDeleteError.
  ///
  /// In vi, this message translates to:
  /// **'Không xoá được dịch vụ.'**
  String get lawyerServiceDeleteError;

  /// No description provided for @lawyerServiceNotFound.
  ///
  /// In vi, this message translates to:
  /// **'Không tìm thấy dịch vụ này.'**
  String get lawyerServiceNotFound;

  /// No description provided for @lawyerScheduleSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Mở các khung giờ bạn nhận tư vấn. Khách chỉ đặt được giờ nằm trong các khung này.'**
  String get lawyerScheduleSubtitle;

  /// No description provided for @lawyerScheduleLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được lịch rảnh.'**
  String get lawyerScheduleLoadError;

  /// No description provided for @lawyerScheduleNotListed.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ chưa được duyệt nên khách hàng chưa thấy lịch của bạn.'**
  String get lawyerScheduleNotListed;

  /// No description provided for @lawyerScheduleAddTitle.
  ///
  /// In vi, this message translates to:
  /// **'Mở khung giờ'**
  String get lawyerScheduleAddTitle;

  /// No description provided for @lawyerScheduleRules.
  ///
  /// In vi, this message translates to:
  /// **'Giờ theo bước {step} phút, trong {days} ngày tới.'**
  String lawyerScheduleRules(int step, int days);

  /// No description provided for @lawyerSchedulePickDays.
  ///
  /// In vi, this message translates to:
  /// **'Chọn ngày'**
  String get lawyerSchedulePickDays;

  /// No description provided for @lawyerSchedulePickDaysHint.
  ///
  /// In vi, this message translates to:
  /// **'Chọn nhiều ngày (có thể qua tháng sau) để mở cùng một khung giờ.'**
  String get lawyerSchedulePickDaysHint;

  /// No description provided for @lawyerScheduleWeekdays.
  ///
  /// In vi, this message translates to:
  /// **'Thứ 2 – Thứ 6'**
  String get lawyerScheduleWeekdays;

  /// No description provided for @lawyerScheduleClearDays.
  ///
  /// In vi, this message translates to:
  /// **'Bỏ chọn'**
  String get lawyerScheduleClearDays;

  /// No description provided for @lawyerScheduleToday.
  ///
  /// In vi, this message translates to:
  /// **'Hôm nay'**
  String get lawyerScheduleToday;

  /// No description provided for @lawyerScheduleFrom.
  ///
  /// In vi, this message translates to:
  /// **'Từ'**
  String get lawyerScheduleFrom;

  /// No description provided for @lawyerScheduleTo.
  ///
  /// In vi, this message translates to:
  /// **'Đến'**
  String get lawyerScheduleTo;

  /// No description provided for @lawyerScheduleAddOne.
  ///
  /// In vi, this message translates to:
  /// **'Mở khung giờ'**
  String get lawyerScheduleAddOne;

  /// No description provided for @lawyerScheduleAddMany.
  ///
  /// In vi, this message translates to:
  /// **'Mở cho {count} ngày'**
  String lawyerScheduleAddMany(int count);

  /// No description provided for @lawyerScheduleNoDays.
  ///
  /// In vi, this message translates to:
  /// **'Chọn ít nhất một ngày.'**
  String get lawyerScheduleNoDays;

  /// No description provided for @lawyerScheduleRangeError.
  ///
  /// In vi, this message translates to:
  /// **'Giờ kết thúc phải sau giờ bắt đầu.'**
  String get lawyerScheduleRangeError;

  /// No description provided for @lawyerScheduleSaveError.
  ///
  /// In vi, this message translates to:
  /// **'Không mở được khung giờ.'**
  String get lawyerScheduleSaveError;

  /// No description provided for @lawyerScheduleAdded.
  ///
  /// In vi, this message translates to:
  /// **'Đã mở khung giờ cho {count} ngày.'**
  String lawyerScheduleAdded(int count);

  /// No description provided for @lawyerScheduleUpcoming.
  ///
  /// In vi, this message translates to:
  /// **'Các khung giờ đã mở'**
  String get lawyerScheduleUpcoming;

  /// No description provided for @lawyerScheduleEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa mở khung giờ nào trong {days} ngày tới.'**
  String lawyerScheduleEmpty(int days);

  /// No description provided for @lawyerScheduleDayEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa mở'**
  String get lawyerScheduleDayEmpty;

  /// No description provided for @lawyerScheduleBooked.
  ///
  /// In vi, this message translates to:
  /// **'{count} lịch hẹn'**
  String lawyerScheduleBooked(int count);

  /// No description provided for @lawyerScheduleDelete.
  ///
  /// In vi, this message translates to:
  /// **'Xoá khung giờ'**
  String get lawyerScheduleDelete;

  /// No description provided for @lawyerScheduleDeleteBooked.
  ///
  /// In vi, this message translates to:
  /// **'Xoá khung giờ và huỷ các lịch hẹn bên trong'**
  String get lawyerScheduleDeleteBooked;

  /// No description provided for @lawyerScheduleDeleteError.
  ///
  /// In vi, this message translates to:
  /// **'Không xoá được khung giờ.'**
  String get lawyerScheduleDeleteError;

  /// No description provided for @lawyerScheduleForceTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xoá khung giờ có lịch hẹn'**
  String get lawyerScheduleForceTitle;

  /// No description provided for @lawyerScheduleForceDescription.
  ///
  /// In vi, this message translates to:
  /// **'Khung giờ {label} có {count} lịch hẹn. Yêu cầu chưa trả lời sẽ bị từ chối, lịch đã nhận sẽ bị huỷ và tính vào số lần huỷ của bạn. Khách được hoàn 100% và nhận lý do dưới đây.'**
  String lawyerScheduleForceDescription(String label, int count);

  /// No description provided for @lawyerScheduleForceReason.
  ///
  /// In vi, this message translates to:
  /// **'Lý do (gửi cho khách)'**
  String get lawyerScheduleForceReason;

  /// No description provided for @lawyerScheduleForceConfirm.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ {count} lịch hẹn và xoá'**
  String lawyerScheduleForceConfirm(int count);

  /// No description provided for @lawyerScheduleForceItemLocked.
  ///
  /// In vi, this message translates to:
  /// **'Không huỷ được nữa'**
  String get lawyerScheduleForceItemLocked;

  /// No description provided for @lawyerScheduleForceLocked.
  ///
  /// In vi, this message translates to:
  /// **'Có lịch hẹn đã bắt đầu hoặc đã quá hạn huỷ nên chưa xoá được khung giờ này.'**
  String get lawyerScheduleForceLocked;

  /// No description provided for @lawyerScheduleForceDone.
  ///
  /// In vi, this message translates to:
  /// **'Đã xoá khung giờ và huỷ {count} lịch hẹn, khách đã được hoàn tiền.'**
  String lawyerScheduleForceDone(int count);

  /// No description provided for @lawyerScheduleWeekHeader.
  ///
  /// In vi, this message translates to:
  /// **'T2,T3,T4,T5,T6,T7,CN'**
  String get lawyerScheduleWeekHeader;

  /// No description provided for @lawyerSchedulePrevMonth.
  ///
  /// In vi, this message translates to:
  /// **'Tháng trước'**
  String get lawyerSchedulePrevMonth;

  /// No description provided for @lawyerScheduleNextMonth.
  ///
  /// In vi, this message translates to:
  /// **'Tháng sau'**
  String get lawyerScheduleNextMonth;

  /// No description provided for @lawyerScheduleLegendOpen.
  ///
  /// In vi, this message translates to:
  /// **'Chọn được'**
  String get lawyerScheduleLegendOpen;

  /// No description provided for @lawyerScheduleLegendPicked.
  ///
  /// In vi, this message translates to:
  /// **'Đang chọn'**
  String get lawyerScheduleLegendPicked;

  /// No description provided for @lawyerScheduleLegendClosed.
  ///
  /// In vi, this message translates to:
  /// **'Không chọn được'**
  String get lawyerScheduleLegendClosed;

  /// No description provided for @lawyerScheduleLegendHasHours.
  ///
  /// In vi, this message translates to:
  /// **'Đã có khung giờ'**
  String get lawyerScheduleLegendHasHours;

  /// No description provided for @practiceLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể tải hồ sơ hành nghề.'**
  String get practiceLoadError;

  /// No description provided for @practiceIntro.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn thiện hồ sơ hành nghề và gửi để quản trị viên kiểm duyệt.'**
  String get practiceIntro;

  /// No description provided for @practicePreviewAction.
  ///
  /// In vi, this message translates to:
  /// **'Xem trang công khai'**
  String get practicePreviewAction;

  /// No description provided for @practiceStatusTitle.
  ///
  /// In vi, this message translates to:
  /// **'Trạng thái hồ sơ'**
  String get practiceStatusTitle;

  /// No description provided for @practiceStatusDraft.
  ///
  /// In vi, this message translates to:
  /// **'Nháp'**
  String get practiceStatusDraft;

  /// No description provided for @practiceStatusPending.
  ///
  /// In vi, this message translates to:
  /// **'Chờ duyệt'**
  String get practiceStatusPending;

  /// No description provided for @practiceStatusApproved.
  ///
  /// In vi, this message translates to:
  /// **'Đã duyệt'**
  String get practiceStatusApproved;

  /// No description provided for @practiceStatusRejected.
  ///
  /// In vi, this message translates to:
  /// **'Bị từ chối'**
  String get practiceStatusRejected;

  /// No description provided for @practiceStatusDraftBody.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ chưa được gửi. Hoàn thành các mục bên dưới rồi bấm \"Gửi duyệt\".'**
  String get practiceStatusDraftBody;

  /// No description provided for @practiceStatusPendingBody.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ đang được quản trị viên kiểm duyệt. Bạn chưa thể chỉnh sửa trong thời gian này.'**
  String get practiceStatusPendingBody;

  /// No description provided for @practiceStatusApprovedBody.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ đã được duyệt. Người dùng có thể tìm thấy và thuê bạn.'**
  String get practiceStatusApprovedBody;

  /// No description provided for @practiceStatusRejectedBody.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ bị từ chối. Hãy chỉnh sửa theo lý do bên dưới rồi gửi duyệt lại.'**
  String get practiceStatusRejectedBody;

  /// No description provided for @practiceSubmittedAt.
  ///
  /// In vi, this message translates to:
  /// **'Gửi lúc {time}'**
  String practiceSubmittedAt(String time);

  /// No description provided for @practiceRejectionReason.
  ///
  /// In vi, this message translates to:
  /// **'Lý do: {reason}'**
  String practiceRejectionReason(String reason);

  /// No description provided for @practiceChecklistTitle.
  ///
  /// In vi, this message translates to:
  /// **'Cần hoàn thành trước khi gửi duyệt'**
  String get practiceChecklistTitle;

  /// No description provided for @practiceChecklistComplete.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ đã đủ thông tin, bạn có thể gửi duyệt'**
  String get practiceChecklistComplete;

  /// No description provided for @practiceSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi duyệt'**
  String get practiceSubmit;

  /// No description provided for @practiceResubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi duyệt lại'**
  String get practiceResubmit;

  /// No description provided for @practiceSubmitError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể gửi hồ sơ, vui lòng thử lại.'**
  String get practiceSubmitError;

  /// No description provided for @practiceSubmitted.
  ///
  /// In vi, this message translates to:
  /// **'Đã gửi hồ sơ, quản trị viên sẽ kiểm duyệt sớm.'**
  String get practiceSubmitted;

  /// No description provided for @practiceRequirementBio.
  ///
  /// In vi, this message translates to:
  /// **'Giới thiệu bản thân'**
  String get practiceRequirementBio;

  /// No description provided for @practiceRequirementYears.
  ///
  /// In vi, this message translates to:
  /// **'Số năm kinh nghiệm'**
  String get practiceRequirementYears;

  /// No description provided for @practiceRequirementLicenseNumber.
  ///
  /// In vi, this message translates to:
  /// **'Số chứng chỉ hành nghề'**
  String get practiceRequirementLicenseNumber;

  /// No description provided for @practiceRequirementBarAssociation.
  ///
  /// In vi, this message translates to:
  /// **'Đoàn luật sư'**
  String get practiceRequirementBarAssociation;

  /// No description provided for @practiceRequirementAreas.
  ///
  /// In vi, this message translates to:
  /// **'Ít nhất 1 lĩnh vực'**
  String get practiceRequirementAreas;

  /// No description provided for @practiceRequirementLicenseDocument.
  ///
  /// In vi, this message translates to:
  /// **'Ảnh/bản scan chứng chỉ hành nghề'**
  String get practiceRequirementLicenseDocument;

  /// No description provided for @practiceRequirementBarCardDocument.
  ///
  /// In vi, this message translates to:
  /// **'Ảnh/bản scan thẻ luật sư'**
  String get practiceRequirementBarCardDocument;

  /// No description provided for @practiceInfoTitle.
  ///
  /// In vi, this message translates to:
  /// **'Thông tin hành nghề'**
  String get practiceInfoTitle;

  /// No description provided for @practiceInfoSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Thông tin này hiển thị trên hồ sơ công khai sau khi được duyệt.'**
  String get practiceInfoSubtitle;

  /// No description provided for @practiceInfoLocked.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ đang chờ duyệt nên tạm khóa chỉnh sửa.'**
  String get practiceInfoLocked;

  /// No description provided for @practiceLicenseNumber.
  ///
  /// In vi, this message translates to:
  /// **'Số chứng chỉ hành nghề'**
  String get practiceLicenseNumber;

  /// No description provided for @practiceBarAssociationHint.
  ///
  /// In vi, this message translates to:
  /// **'VD: Đoàn Luật sư TP. Hồ Chí Minh'**
  String get practiceBarAssociationHint;

  /// No description provided for @practiceInfoApproved.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ đã được duyệt và đang hiển thị như dưới đây.'**
  String get practiceInfoApproved;

  /// No description provided for @practiceInfoApprovedHint.
  ///
  /// In vi, this message translates to:
  /// **'Muốn thay đổi bất kỳ thông tin nào, hãy tạo yêu cầu ở mục Cập nhật hồ sơ hành nghề bên dưới. Hồ sơ giữ nguyên cho đến khi quản trị viên duyệt.'**
  String get practiceInfoApprovedHint;

  /// No description provided for @practiceYears.
  ///
  /// In vi, this message translates to:
  /// **'Số năm kinh nghiệm'**
  String get practiceYears;

  /// No description provided for @practiceYearsInvalid.
  ///
  /// In vi, this message translates to:
  /// **'Số năm kinh nghiệm phải là số nguyên từ 0 đến 70'**
  String get practiceYearsInvalid;

  /// No description provided for @practiceProvince.
  ///
  /// In vi, this message translates to:
  /// **'Tỉnh/thành phố'**
  String get practiceProvince;

  /// No description provided for @practiceProvinceHint.
  ///
  /// In vi, this message translates to:
  /// **'VD: TP. Hồ Chí Minh'**
  String get practiceProvinceHint;

  /// No description provided for @practiceLawFirm.
  ///
  /// In vi, this message translates to:
  /// **'Văn phòng/công ty luật'**
  String get practiceLawFirm;

  /// No description provided for @practiceLawFirmHint.
  ///
  /// In vi, this message translates to:
  /// **'Không bắt buộc'**
  String get practiceLawFirmHint;

  /// No description provided for @practiceBio.
  ///
  /// In vi, this message translates to:
  /// **'Giới thiệu'**
  String get practiceBio;

  /// No description provided for @practiceBioHint.
  ///
  /// In vi, this message translates to:
  /// **'Kinh nghiệm, thế mạnh và các vụ việc tiêu biểu của bạn...'**
  String get practiceBioHint;

  /// No description provided for @practiceBioCount.
  ///
  /// In vi, this message translates to:
  /// **'{count}/{max} ký tự'**
  String practiceBioCount(int count, int max);

  /// No description provided for @practiceAreasLabel.
  ///
  /// In vi, this message translates to:
  /// **'Lĩnh vực tư vấn'**
  String get practiceAreasLabel;

  /// No description provided for @practiceAreasHint.
  ///
  /// In vi, this message translates to:
  /// **'Chọn tối đa {max} lĩnh vực.'**
  String practiceAreasHint(int max);

  /// No description provided for @practiceSave.
  ///
  /// In vi, this message translates to:
  /// **'Lưu thông tin'**
  String get practiceSave;

  /// No description provided for @practiceSaved.
  ///
  /// In vi, this message translates to:
  /// **'Đã lưu thông tin hành nghề.'**
  String get practiceSaved;

  /// No description provided for @practiceSaveError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể lưu thông tin, vui lòng thử lại.'**
  String get practiceSaveError;

  /// No description provided for @practiceExperienceTitle.
  ///
  /// In vi, this message translates to:
  /// **'Học vấn & công tác'**
  String get practiceExperienceTitle;

  /// No description provided for @practiceExperienceSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Quá trình đào tạo và làm việc hiển thị trên hồ sơ.'**
  String get practiceExperienceSubtitle;

  /// No description provided for @practiceExperienceEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có mục nào.'**
  String get practiceExperienceEmpty;

  /// No description provided for @practiceExperienceAdd.
  ///
  /// In vi, this message translates to:
  /// **'Thêm'**
  String get practiceExperienceAdd;

  /// No description provided for @practiceExperienceAddTitle.
  ///
  /// In vi, this message translates to:
  /// **'Thêm học vấn/công tác'**
  String get practiceExperienceAddTitle;

  /// No description provided for @practiceExperienceEditTitle.
  ///
  /// In vi, this message translates to:
  /// **'Sửa học vấn/công tác'**
  String get practiceExperienceEditTitle;

  /// No description provided for @practiceExperienceEdit.
  ///
  /// In vi, this message translates to:
  /// **'Sửa'**
  String get practiceExperienceEdit;

  /// No description provided for @practiceExperienceDelete.
  ///
  /// In vi, this message translates to:
  /// **'Xóa'**
  String get practiceExperienceDelete;

  /// No description provided for @practiceExperienceFormHint.
  ///
  /// In vi, this message translates to:
  /// **'Bỏ trống ngày kết thúc nếu bạn vẫn đang học/làm việc tại đây.'**
  String get practiceExperienceFormHint;

  /// No description provided for @practiceExperienceEducation.
  ///
  /// In vi, this message translates to:
  /// **'Học vấn'**
  String get practiceExperienceEducation;

  /// No description provided for @practiceExperienceWork.
  ///
  /// In vi, this message translates to:
  /// **'Công tác'**
  String get practiceExperienceWork;

  /// No description provided for @practiceExperienceDegree.
  ///
  /// In vi, this message translates to:
  /// **'Bằng cấp'**
  String get practiceExperienceDegree;

  /// No description provided for @practiceExperiencePosition.
  ///
  /// In vi, this message translates to:
  /// **'Chức danh'**
  String get practiceExperiencePosition;

  /// No description provided for @practiceExperienceSchool.
  ///
  /// In vi, this message translates to:
  /// **'Trường/cơ sở đào tạo'**
  String get practiceExperienceSchool;

  /// No description provided for @practiceExperienceOrganization.
  ///
  /// In vi, this message translates to:
  /// **'Nơi công tác'**
  String get practiceExperienceOrganization;

  /// No description provided for @practiceExperienceFrom.
  ///
  /// In vi, this message translates to:
  /// **'Từ ngày'**
  String get practiceExperienceFrom;

  /// No description provided for @practiceExperienceTo.
  ///
  /// In vi, this message translates to:
  /// **'Đến ngày'**
  String get practiceExperienceTo;

  /// No description provided for @practiceExperienceToHint.
  ///
  /// In vi, this message translates to:
  /// **'Để trống nếu đang tiếp tục'**
  String get practiceExperienceToHint;

  /// No description provided for @practiceExperienceRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng nhập đủ tên và nơi học/công tác.'**
  String get practiceExperienceRequired;

  /// No description provided for @practiceExperienceDateRange.
  ///
  /// In vi, this message translates to:
  /// **'Ngày kết thúc phải sau ngày bắt đầu.'**
  String get practiceExperienceDateRange;

  /// No description provided for @practiceExperienceSave.
  ///
  /// In vi, this message translates to:
  /// **'Lưu'**
  String get practiceExperienceSave;

  /// No description provided for @practiceExperienceSaveError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể lưu, vui lòng thử lại.'**
  String get practiceExperienceSaveError;

  /// No description provided for @practiceExperienceDeleteTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xóa mục này?'**
  String get practiceExperienceDeleteTitle;

  /// No description provided for @practiceExperienceDeleteBody.
  ///
  /// In vi, this message translates to:
  /// **'{title} — {organization}'**
  String practiceExperienceDeleteBody(String title, String organization);

  /// No description provided for @practiceExperienceDeleteError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể xóa, vui lòng thử lại.'**
  String get practiceExperienceDeleteError;

  /// No description provided for @practiceExperienceAddress.
  ///
  /// In vi, this message translates to:
  /// **'Địa chỉ nơi công tác'**
  String get practiceExperienceAddress;

  /// No description provided for @practiceExperienceAddressHint.
  ///
  /// In vi, this message translates to:
  /// **'Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố'**
  String get practiceExperienceAddressHint;

  /// No description provided for @practiceExperienceAddressRequiredHint.
  ///
  /// In vi, this message translates to:
  /// **'Bắt buộc với nơi bạn đang công tác. Quản trị viên sẽ kiểm tra và có thể liên hệ để xác minh.'**
  String get practiceExperienceAddressRequiredHint;

  /// No description provided for @practiceExperienceAddressOptionalHint.
  ///
  /// In vi, this message translates to:
  /// **'Không bắt buộc với nơi đã nghỉ.'**
  String get practiceExperienceAddressOptionalHint;

  /// No description provided for @practiceExperienceAddressRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng nhập địa chỉ nơi bạn đang công tác.'**
  String get practiceExperienceAddressRequired;

  /// No description provided for @practiceExperienceLocked.
  ///
  /// In vi, this message translates to:
  /// **'Học vấn và công tác đã được duyệt. Muốn thêm, sửa hoặc gỡ, hãy gửi yêu cầu ở mục Cập nhật hồ sơ hành nghề bên dưới.'**
  String get practiceExperienceLocked;

  /// No description provided for @practiceDocumentsTitle.
  ///
  /// In vi, this message translates to:
  /// **'Giấy tờ hành nghề'**
  String get practiceDocumentsTitle;

  /// No description provided for @practiceDocumentsSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ quản trị viên và bạn xem được các giấy tờ này.'**
  String get practiceDocumentsSubtitle;

  /// No description provided for @practiceDocumentsLocked.
  ///
  /// In vi, this message translates to:
  /// **'Giấy tờ chỉ thay đổi được khi hồ sơ ở trạng thái nháp hoặc bị từ chối.'**
  String get practiceDocumentsLocked;

  /// No description provided for @practiceDocumentRequired.
  ///
  /// In vi, this message translates to:
  /// **'Bắt buộc'**
  String get practiceDocumentRequired;

  /// No description provided for @practiceDocumentLicense.
  ///
  /// In vi, this message translates to:
  /// **'Chứng chỉ hành nghề'**
  String get practiceDocumentLicense;

  /// No description provided for @practiceDocumentBarCard.
  ///
  /// In vi, this message translates to:
  /// **'Thẻ luật sư'**
  String get practiceDocumentBarCard;

  /// No description provided for @practiceDocumentIdCard.
  ///
  /// In vi, this message translates to:
  /// **'CCCD'**
  String get practiceDocumentIdCard;

  /// No description provided for @practiceDocumentDegree.
  ///
  /// In vi, this message translates to:
  /// **'Bằng cấp'**
  String get practiceDocumentDegree;

  /// No description provided for @practiceDocumentOther.
  ///
  /// In vi, this message translates to:
  /// **'Giấy tờ khác'**
  String get practiceDocumentOther;

  /// No description provided for @practiceDocumentUpload.
  ///
  /// In vi, this message translates to:
  /// **'Tải lên'**
  String get practiceDocumentUpload;

  /// No description provided for @practiceDocumentUploadTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tải lên: {type}'**
  String practiceDocumentUploadTitle(String type);

  /// No description provided for @practiceDocumentPickFile.
  ///
  /// In vi, this message translates to:
  /// **'Chọn tệp PDF hoặc ảnh'**
  String get practiceDocumentPickFile;

  /// No description provided for @practiceDocumentTakePhoto.
  ///
  /// In vi, this message translates to:
  /// **'Chụp ảnh'**
  String get practiceDocumentTakePhoto;

  /// No description provided for @practiceDocumentFormatHint.
  ///
  /// In vi, this message translates to:
  /// **'PDF, JPEG, PNG hoặc WEBP, tối đa 10MB mỗi file.'**
  String get practiceDocumentFormatHint;

  /// No description provided for @practiceDocumentTypeNotAllowed.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ chấp nhận file PDF, JPEG, PNG hoặc WEBP.'**
  String get practiceDocumentTypeNotAllowed;

  /// No description provided for @practiceDocumentTooLarge.
  ///
  /// In vi, this message translates to:
  /// **'Kích thước file không được vượt quá 10MB.'**
  String get practiceDocumentTooLarge;

  /// No description provided for @practiceDocumentEmpty.
  ///
  /// In vi, this message translates to:
  /// **'File rỗng, vui lòng chọn file khác.'**
  String get practiceDocumentEmpty;

  /// No description provided for @practiceDocumentUploadError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể tải file lên, vui lòng thử lại.'**
  String get practiceDocumentUploadError;

  /// No description provided for @practiceDocumentUploaded.
  ///
  /// In vi, this message translates to:
  /// **'Đã tải lên {name}.'**
  String practiceDocumentUploaded(String name);

  /// No description provided for @practiceDocumentView.
  ///
  /// In vi, this message translates to:
  /// **'Xem'**
  String get practiceDocumentView;

  /// No description provided for @practiceDocumentViewError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể mở file, vui lòng thử lại.'**
  String get practiceDocumentViewError;

  /// No description provided for @practiceDocumentDelete.
  ///
  /// In vi, this message translates to:
  /// **'Xóa'**
  String get practiceDocumentDelete;

  /// No description provided for @practiceDocumentDeleteTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xóa giấy tờ này?'**
  String get practiceDocumentDeleteTitle;

  /// No description provided for @practiceDocumentDeleteError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể xóa giấy tờ, vui lòng thử lại.'**
  String get practiceDocumentDeleteError;

  /// No description provided for @practiceDocumentMeta.
  ///
  /// In vi, this message translates to:
  /// **'{size} · {date}'**
  String practiceDocumentMeta(String size, String date);

  /// No description provided for @practiceDocumentPreviousTitle.
  ///
  /// In vi, this message translates to:
  /// **'Giấy tờ cũ đã được thay thế'**
  String get practiceDocumentPreviousTitle;

  /// No description provided for @practiceDocumentPreviousHint.
  ///
  /// In vi, this message translates to:
  /// **'Vẫn được lưu lại để đối chiếu, không còn hiệu lực trên hồ sơ.'**
  String get practiceDocumentPreviousHint;

  /// No description provided for @practiceDocumentReplacedOn.
  ///
  /// In vi, this message translates to:
  /// **'{name} · thay thế ngày {date}'**
  String practiceDocumentReplacedOn(String name, String date);

  /// No description provided for @credentialUpdateTitle.
  ///
  /// In vi, this message translates to:
  /// **'Cập nhật hồ sơ hành nghề'**
  String get credentialUpdateTitle;

  /// No description provided for @credentialUpdateSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Mọi thay đổi của hồ sơ đã duyệt (giới thiệu, kinh nghiệm, lĩnh vực, chứng chỉ, đoàn luật sư, học vấn, công tác, giấy tờ) đều qua một yêu cầu. Hồ sơ hiện tại giữ nguyên cho đến khi quản trị viên duyệt.'**
  String get credentialUpdateSubtitle;

  /// No description provided for @credentialUpdateBioChanged.
  ///
  /// In vi, this message translates to:
  /// **'Phần giới thiệu đã được sửa so với bản đang hiển thị.'**
  String get credentialUpdateBioChanged;

  /// No description provided for @credentialUpdateStart.
  ///
  /// In vi, this message translates to:
  /// **'Tạo yêu cầu cập nhật'**
  String get credentialUpdateStart;

  /// No description provided for @credentialUpdateActionError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể thực hiện, vui lòng thử lại.'**
  String get credentialUpdateActionError;

  /// No description provided for @credentialUpdateLastRejected.
  ///
  /// In vi, this message translates to:
  /// **'Yêu cầu cập nhật gần nhất bị từ chối: {reason}'**
  String credentialUpdateLastRejected(String reason);

  /// No description provided for @credentialUpdateLastApproved.
  ///
  /// In vi, this message translates to:
  /// **'Yêu cầu cập nhật gần nhất đã được duyệt lúc {time}'**
  String credentialUpdateLastApproved(String time);

  /// No description provided for @credentialUpdatePending.
  ///
  /// In vi, this message translates to:
  /// **'Yêu cầu đang chờ quản trị viên duyệt. Gửi lúc {time}'**
  String credentialUpdatePending(String time);

  /// No description provided for @credentialUpdateCurrentValue.
  ///
  /// In vi, this message translates to:
  /// **'Hiện tại: {value}'**
  String credentialUpdateCurrentValue(String value);

  /// No description provided for @credentialUpdateCurrent.
  ///
  /// In vi, this message translates to:
  /// **'Hiện tại'**
  String get credentialUpdateCurrent;

  /// No description provided for @credentialUpdateProposed.
  ///
  /// In vi, this message translates to:
  /// **'Đề xuất'**
  String get credentialUpdateProposed;

  /// No description provided for @credentialUpdateBefore.
  ///
  /// In vi, this message translates to:
  /// **'Cũ'**
  String get credentialUpdateBefore;

  /// No description provided for @credentialUpdateAfter.
  ///
  /// In vi, this message translates to:
  /// **'Mới'**
  String get credentialUpdateAfter;

  /// No description provided for @credentialUpdateUnchanged.
  ///
  /// In vi, this message translates to:
  /// **'Không đổi'**
  String get credentialUpdateUnchanged;

  /// No description provided for @credentialUpdateSaveFields.
  ///
  /// In vi, this message translates to:
  /// **'Lưu thay đổi'**
  String get credentialUpdateSaveFields;

  /// No description provided for @credentialUpdateCurrentDocuments.
  ///
  /// In vi, this message translates to:
  /// **'Giấy tờ đang có hiệu lực'**
  String get credentialUpdateCurrentDocuments;

  /// No description provided for @credentialUpdateReplaceHint.
  ///
  /// In vi, this message translates to:
  /// **'Đánh dấu giấy tờ cần thay. Sau khi được duyệt, giấy tờ cũ vẫn được lưu lại làm bản cũ.'**
  String get credentialUpdateReplaceHint;

  /// No description provided for @credentialUpdateReplace.
  ///
  /// In vi, this message translates to:
  /// **'Thay thế'**
  String get credentialUpdateReplace;

  /// No description provided for @credentialUpdateNewDocuments.
  ///
  /// In vi, this message translates to:
  /// **'Giấy tờ mới'**
  String get credentialUpdateNewDocuments;

  /// No description provided for @credentialUpdateNoNewDocuments.
  ///
  /// In vi, this message translates to:
  /// **'Không có giấy tờ mới.'**
  String get credentialUpdateNoNewDocuments;

  /// No description provided for @credentialUpdateReplacedDocuments.
  ///
  /// In vi, this message translates to:
  /// **'Giấy tờ được thay thế'**
  String get credentialUpdateReplacedDocuments;

  /// No description provided for @credentialUpdateNoReplacedDocuments.
  ///
  /// In vi, this message translates to:
  /// **'Không thay giấy tờ nào.'**
  String get credentialUpdateNoReplacedDocuments;

  /// No description provided for @credentialUpdateNewBadge.
  ///
  /// In vi, this message translates to:
  /// **'Mới'**
  String get credentialUpdateNewBadge;

  /// No description provided for @credentialUpdateOldBadge.
  ///
  /// In vi, this message translates to:
  /// **'Bản cũ · vẫn được lưu'**
  String get credentialUpdateOldBadge;

  /// No description provided for @credentialUpdateDocumentType.
  ///
  /// In vi, this message translates to:
  /// **'Loại giấy tờ'**
  String get credentialUpdateDocumentType;

  /// No description provided for @credentialUpdateUploadNew.
  ///
  /// In vi, this message translates to:
  /// **'Tải giấy tờ mới'**
  String get credentialUpdateUploadNew;

  /// No description provided for @credentialUpdateWouldMiss.
  ///
  /// In vi, this message translates to:
  /// **'Sau khi cập nhật, hồ sơ sẽ thiếu: {items}'**
  String credentialUpdateWouldMiss(String items);

  /// No description provided for @credentialUpdateSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi duyệt cập nhật'**
  String get credentialUpdateSubmit;

  /// No description provided for @credentialUpdateCancel.
  ///
  /// In vi, this message translates to:
  /// **'Hủy yêu cầu'**
  String get credentialUpdateCancel;

  /// No description provided for @credentialUpdateCancelTitle.
  ///
  /// In vi, this message translates to:
  /// **'Hủy yêu cầu cập nhật?'**
  String get credentialUpdateCancelTitle;

  /// No description provided for @credentialUpdateCancelBody.
  ///
  /// In vi, this message translates to:
  /// **'Các giấy tờ mới trong yêu cầu sẽ bị xóa. Hồ sơ hiện tại không thay đổi.'**
  String get credentialUpdateCancelBody;

  /// No description provided for @credentialUpdateCurrentExperiences.
  ///
  /// In vi, this message translates to:
  /// **'Học vấn & công tác đang hiển thị'**
  String get credentialUpdateCurrentExperiences;

  /// No description provided for @credentialUpdateExperienceHint.
  ///
  /// In vi, this message translates to:
  /// **'Bấm Sửa để đề xuất bản mới (mục cũ được gỡ khi yêu cầu được duyệt), hoặc đánh dấu Gỡ để bỏ một mục. Nên tải kèm bằng cấp hoặc giấy tờ chứng minh ở phần giấy tờ mới.'**
  String get credentialUpdateExperienceHint;

  /// No description provided for @credentialUpdateRemove.
  ///
  /// In vi, this message translates to:
  /// **'Gỡ'**
  String get credentialUpdateRemove;

  /// No description provided for @credentialUpdateAddExperience.
  ///
  /// In vi, this message translates to:
  /// **'Thêm học vấn/công tác'**
  String get credentialUpdateAddExperience;

  /// No description provided for @credentialUpdateEditExperienceTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đề xuất bản mới'**
  String get credentialUpdateEditExperienceTitle;

  /// No description provided for @credentialUpdateExperienceFormHint.
  ///
  /// In vi, this message translates to:
  /// **'Mục này chỉ hiển thị trên hồ sơ sau khi quản trị viên duyệt yêu cầu. Bỏ trống ngày kết thúc nếu bạn vẫn đang học/làm việc tại đây.'**
  String get credentialUpdateExperienceFormHint;

  /// No description provided for @credentialUpdateNewExperiences.
  ///
  /// In vi, this message translates to:
  /// **'Học vấn & công tác mới'**
  String get credentialUpdateNewExperiences;

  /// No description provided for @credentialUpdateNoNewExperiences.
  ///
  /// In vi, this message translates to:
  /// **'Không thêm mục nào.'**
  String get credentialUpdateNoNewExperiences;

  /// No description provided for @credentialUpdateRemovedExperiences.
  ///
  /// In vi, this message translates to:
  /// **'Học vấn & công tác được gỡ'**
  String get credentialUpdateRemovedExperiences;

  /// No description provided for @credentialUpdateRemovedBadge.
  ///
  /// In vi, this message translates to:
  /// **'Gỡ khỏi hồ sơ · vẫn được lưu'**
  String get credentialUpdateRemovedBadge;

  /// No description provided for @credentialUpdateNoRemovedExperiences.
  ///
  /// In vi, this message translates to:
  /// **'Không gỡ mục nào.'**
  String get credentialUpdateNoRemovedExperiences;

  /// No description provided for @lawyerPreviewBanner.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đang xem trang của mình như khách hàng thấy'**
  String get lawyerPreviewBanner;

  /// No description provided for @lawyerPreviewNotListed.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ chưa được duyệt nên khách hàng chưa thấy trang này. Đây là bản xem trước.'**
  String get lawyerPreviewNotListed;

  /// No description provided for @lawyerPreviewBookingNotice.
  ///
  /// In vi, this message translates to:
  /// **'Bản xem trước: khách hàng chọn dịch vụ, thời gian và gửi yêu cầu tư vấn tại đây.'**
  String get lawyerPreviewBookingNotice;

  /// No description provided for @lawyerPreviewLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được trang xem trước.'**
  String get lawyerPreviewLoadError;

  /// No description provided for @lawyerEarningsLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được thu nhập. Vui lòng thử lại.'**
  String get lawyerEarningsLoadError;

  /// No description provided for @lawyerEarningsAvailableHint.
  ///
  /// In vi, this message translates to:
  /// **'Đã qua thời hạn khiếu nại, rút bất cứ lúc nào.'**
  String get lawyerEarningsAvailableHint;

  /// No description provided for @lawyerEarningsPendingHint.
  ///
  /// In vi, this message translates to:
  /// **'Thu nhập còn trong thời hạn khiếu nại của khách.'**
  String get lawyerEarningsPendingHint;

  /// No description provided for @lawyerEarningsTotalEarned.
  ///
  /// In vi, this message translates to:
  /// **'Tổng thu nhập'**
  String get lawyerEarningsTotalEarned;

  /// No description provided for @lawyerEarningsTotalEarnedHint.
  ///
  /// In vi, this message translates to:
  /// **'Từ {count} phiên đã hoàn thành'**
  String lawyerEarningsTotalEarnedHint(int count);

  /// No description provided for @lawyerEarningsTotalFee.
  ///
  /// In vi, this message translates to:
  /// **'Phí nền tảng đã trả'**
  String get lawyerEarningsTotalFee;

  /// No description provided for @lawyerEarningsTotalFeeHint.
  ///
  /// In vi, this message translates to:
  /// **'Đã trừ sẵn trong các phiên trên'**
  String get lawyerEarningsTotalFeeHint;

  /// No description provided for @lawyerEarningsEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có phiên tư vấn nào ở mục này.'**
  String get lawyerEarningsEmpty;

  /// No description provided for @lawyerEarningsTabAll.
  ///
  /// In vi, this message translates to:
  /// **'Tất cả'**
  String get lawyerEarningsTabAll;

  /// No description provided for @lawyerEarningsTabSettled.
  ///
  /// In vi, this message translates to:
  /// **'Đã nhận'**
  String get lawyerEarningsTabSettled;

  /// No description provided for @lawyerEarningsTabReleased.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ'**
  String get lawyerEarningsTabReleased;

  /// No description provided for @lawyerEarningsTabHeld.
  ///
  /// In vi, this message translates to:
  /// **'Đang giữ'**
  String get lawyerEarningsTabHeld;

  /// No description provided for @lawyerEarningsTabDisputed.
  ///
  /// In vi, this message translates to:
  /// **'Bị hoàn một phần'**
  String get lawyerEarningsTabDisputed;

  /// No description provided for @lawyerEarningsStateHeld.
  ///
  /// In vi, this message translates to:
  /// **'Đang giữ'**
  String get lawyerEarningsStateHeld;

  /// No description provided for @lawyerEarningsStateReleased.
  ///
  /// In vi, this message translates to:
  /// **'Chờ hết hạn khiếu nại'**
  String get lawyerEarningsStateReleased;

  /// No description provided for @lawyerEarningsStateSettled.
  ///
  /// In vi, this message translates to:
  /// **'Đã vào ví'**
  String get lawyerEarningsStateSettled;

  /// No description provided for @lawyerEarningsStateRefunded.
  ///
  /// In vi, this message translates to:
  /// **'Đã hoàn khách'**
  String get lawyerEarningsStateRefunded;

  /// No description provided for @lawyerEarningsStatePartiallyRefunded.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn một phần'**
  String get lawyerEarningsStatePartiallyRefunded;

  /// No description provided for @lawyerEarningsSettleOn.
  ///
  /// In vi, this message translates to:
  /// **'Về ví {date}'**
  String lawyerEarningsSettleOn(String date);

  /// No description provided for @lawyerEarningsBreakdown.
  ///
  /// In vi, this message translates to:
  /// **'Giá {price} · phí {fee}'**
  String lawyerEarningsBreakdown(String price, String fee);

  /// Name in the lawyer's AI assistant header
  ///
  /// In vi, this message translates to:
  /// **'LegalMateVN AI'**
  String get lawyerAssistantName;

  /// Under the name in the lawyer's AI assistant header
  ///
  /// In vi, this message translates to:
  /// **'Trợ lý AI cho luật sư'**
  String get lawyerAssistantSubtitle;

  /// Tooltip of the round AI button over the lawyer tabs
  ///
  /// In vi, this message translates to:
  /// **'Hỏi Trợ lý AI'**
  String get lawyerAssistantOpen;

  /// Greeting on a new conversation of the lawyer's AI assistant
  ///
  /// In vi, this message translates to:
  /// **'Chào luật sư {name} 👋'**
  String lawyerAssistantGreeting(String name);

  /// Under the greeting of the lawyer's AI assistant
  ///
  /// In vi, this message translates to:
  /// **'Hỏi về lịch hẹn, khách hàng, thu nhập của bạn, hoặc hỏi luật.'**
  String get lawyerAssistantWelcome;

  /// Suggested question
  ///
  /// In vi, this message translates to:
  /// **'Hôm nay tôi có lịch nào?'**
  String get lawyerAssistantQSchedule;

  /// Suggested question
  ///
  /// In vi, this message translates to:
  /// **'Thu nhập tháng này so với tháng trước thế nào?'**
  String get lawyerAssistantQEarnings;

  /// Suggested question
  ///
  /// In vi, this message translates to:
  /// **'Có yêu cầu nào đang chờ tôi không?'**
  String get lawyerAssistantQPending;

  /// Suggested question
  ///
  /// In vi, this message translates to:
  /// **'Khách nào quay lại nhiều nhất?'**
  String get lawyerAssistantQClients;

  /// Above the page cards under a lawyer's data answer
  ///
  /// In vi, this message translates to:
  /// **'Xem chi tiết'**
  String get answerSeeDetails;

  /// When the answer's Word file can't be shown as a PDF in the app, above the save/share button
  ///
  /// In vi, this message translates to:
  /// **'Không xem được câu trả lời trong ứng dụng lúc này. Bạn vẫn có thể lưu hoặc chia sẻ file Word để mở bằng ứng dụng khác.'**
  String get answerPdfFallback;

  /// No description provided for @legalTermsOfUse.
  ///
  /// In vi, this message translates to:
  /// **'Điều khoản sử dụng'**
  String get legalTermsOfUse;

  /// No description provided for @legalPrivacyPolicy.
  ///
  /// In vi, this message translates to:
  /// **'Chính sách bảo mật'**
  String get legalPrivacyPolicy;

  /// No description provided for @legalLawyerTerms.
  ///
  /// In vi, this message translates to:
  /// **'Quy định dành cho luật sư'**
  String get legalLawyerTerms;

  /// No description provided for @legalSectionTitle.
  ///
  /// In vi, this message translates to:
  /// **'Điều khoản & chính sách'**
  String get legalSectionTitle;

  /// No description provided for @legalSectionHint.
  ///
  /// In vi, this message translates to:
  /// **'Điều khoản sử dụng, chính sách bảo mật'**
  String get legalSectionHint;

  /// No description provided for @legalAgreePrefix.
  ///
  /// In vi, this message translates to:
  /// **'Tôi đã đọc và đồng ý với'**
  String get legalAgreePrefix;

  /// No description provided for @legalAnd.
  ///
  /// In vi, this message translates to:
  /// **'và'**
  String get legalAnd;

  /// No description provided for @legalRequired.
  ///
  /// In vi, this message translates to:
  /// **'Bạn cần đồng ý với các điều khoản để đăng ký.'**
  String get legalRequired;

  /// Account → Terms & policies: the agreement on record from sign-up
  ///
  /// In vi, this message translates to:
  /// **'Bạn đã đồng ý phiên bản {version} vào ngày {date}.'**
  String legalAcceptedOn(String version, String date);

  /// No description provided for @legalLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được văn bản. Vui lòng thử lại.'**
  String get legalLoadError;

  /// No description provided for @legalNotFound.
  ///
  /// In vi, this message translates to:
  /// **'Không tìm thấy văn bản này.'**
  String get legalNotFound;

  /// No description provided for @invoiceSectionTitle.
  ///
  /// In vi, this message translates to:
  /// **'Hóa đơn'**
  String get invoiceSectionTitle;

  /// No description provided for @invoiceSectionHint.
  ///
  /// In vi, this message translates to:
  /// **'Hóa đơn giá trị gia tăng của phiên tư vấn này. Bản PDF cũng đã được gửi tới email của bạn.'**
  String get invoiceSectionHint;

  /// Consultation page → Invoices: an invoice's series and number
  ///
  /// In vi, this message translates to:
  /// **'Ký hiệu {series} · Số {number}'**
  String invoiceNumber(String series, String number);

  /// No description provided for @invoiceIssuedOn.
  ///
  /// In vi, this message translates to:
  /// **'Ngày lập {date}'**
  String invoiceIssuedOn(String date);

  /// No description provided for @invoiceStatusIssued.
  ///
  /// In vi, this message translates to:
  /// **'Đã phát hành'**
  String get invoiceStatusIssued;

  /// No description provided for @invoiceStatusCancelled.
  ///
  /// In vi, this message translates to:
  /// **'Đã hủy'**
  String get invoiceStatusCancelled;

  /// No description provided for @invoiceStatusReplaced.
  ///
  /// In vi, this message translates to:
  /// **'Đã bị thay thế'**
  String get invoiceStatusReplaced;

  /// No description provided for @invoiceDownload.
  ///
  /// In vi, this message translates to:
  /// **'Lưu hoặc chia sẻ PDF'**
  String get invoiceDownload;

  /// No description provided for @invoiceLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được hóa đơn. Vui lòng thử lại.'**
  String get invoiceLoadError;

  /// No description provided for @guideTitle.
  ///
  /// In vi, this message translates to:
  /// **'Hướng dẫn sử dụng'**
  String get guideTitle;

  /// No description provided for @guideMenuHint.
  ///
  /// In vi, this message translates to:
  /// **'Từng bước dùng LegalMateVN, có ảnh minh hoạ'**
  String get guideMenuHint;

  /// No description provided for @guideSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Từng bước dùng LegalMateVN, kèm ảnh chụp màn hình. Ô đỏ có số là chỗ cần chạm.'**
  String get guideSubtitle;

  /// No description provided for @guideForClients.
  ///
  /// In vi, this message translates to:
  /// **'Dành cho khách hàng'**
  String get guideForClients;

  /// No description provided for @guideForLawyers.
  ///
  /// In vi, this message translates to:
  /// **'Dành cho luật sư'**
  String get guideForLawyers;

  /// No description provided for @guideNext.
  ///
  /// In vi, this message translates to:
  /// **'Bài tiếp theo'**
  String get guideNext;

  /// No description provided for @guideNotFound.
  ///
  /// In vi, this message translates to:
  /// **'Không tìm thấy bài hướng dẫn này.'**
  String get guideNotFound;

  /// No description provided for @guideStillStuck.
  ///
  /// In vi, this message translates to:
  /// **'Vẫn chưa rõ? Hỏi Trợ lý AI trong ứng dụng.'**
  String get guideStillStuck;

  /// No description provided for @guideImageLabel.
  ///
  /// In vi, this message translates to:
  /// **'Ảnh chụp màn hình bước {step}: {title}'**
  String guideImageLabel(int step, String title);

  /// No description provided for @authOr.
  ///
  /// In vi, this message translates to:
  /// **'hoặc'**
  String get authOr;

  /// No description provided for @continueWithGoogle.
  ///
  /// In vi, this message translates to:
  /// **'Tiếp tục với Google'**
  String get continueWithGoogle;

  /// No description provided for @googleTermsPrefix.
  ///
  /// In vi, this message translates to:
  /// **'Tiếp tục với Google là bạn đồng ý với'**
  String get googleTermsPrefix;

  /// No description provided for @googleSignInFailed.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập bằng Google không thành công, vui lòng thử lại.'**
  String get googleSignInFailed;

  /// No description provided for @googleLawyerUsePassword.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản luật sư đăng nhập bằng email và mật khẩu.'**
  String get googleLawyerUsePassword;

  /// No description provided for @googleSectionTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập bằng Google'**
  String get googleSectionTitle;

  /// No description provided for @googleLinked.
  ///
  /// In vi, this message translates to:
  /// **'Đã liên kết'**
  String get googleLinked;

  /// No description provided for @googleNotLinked.
  ///
  /// In vi, this message translates to:
  /// **'Chưa liên kết'**
  String get googleNotLinked;

  /// No description provided for @googleNotLinkedBody.
  ///
  /// In vi, this message translates to:
  /// **'Để liên kết, đăng xuất rồi bấm \"Tiếp tục với Google\" ở màn đăng nhập bằng tài khoản Google có cùng email này. Bạn sẽ cần nhập mật khẩu một lần để xác nhận.'**
  String get googleNotLinkedBody;

  /// No description provided for @googleUnlink.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ liên kết Google'**
  String get googleUnlink;

  /// No description provided for @googleUnlinkConfirmBody.
  ///
  /// In vi, this message translates to:
  /// **'Sau khi huỷ, bạn chỉ đăng nhập được bằng email và mật khẩu. Muốn dùng lại Google, bấm \"Tiếp tục với Google\" ở màn đăng nhập và nhập mật khẩu để liên kết lại.'**
  String get googleUnlinkConfirmBody;

  /// No description provided for @googleUnlinkConfirm.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ liên kết'**
  String get googleUnlinkConfirm;

  /// No description provided for @googleUnlinkNeedsPassword.
  ///
  /// In vi, this message translates to:
  /// **'Hãy đặt mật khẩu trước khi huỷ liên kết Google, nếu không bạn sẽ không đăng nhập được nữa.'**
  String get googleUnlinkNeedsPassword;

  /// No description provided for @setPassword.
  ///
  /// In vi, this message translates to:
  /// **'Đặt mật khẩu'**
  String get setPassword;

  /// No description provided for @setPasswordHint.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản đăng nhập bằng Google, chưa có mật khẩu'**
  String get setPasswordHint;

  /// No description provided for @setPasswordBody.
  ///
  /// In vi, this message translates to:
  /// **'Chúng tôi sẽ gửi liên kết đặt mật khẩu tới {email}. Đặt xong, bạn đăng nhập được bằng cả mật khẩu lẫn Google.'**
  String setPasswordBody(String email);

  /// No description provided for @setPasswordSend.
  ///
  /// In vi, this message translates to:
  /// **'Gửi email'**
  String get setPasswordSend;

  /// No description provided for @deleteCodeLabel.
  ///
  /// In vi, this message translates to:
  /// **'Mã xác nhận gửi qua email'**
  String get deleteCodeLabel;

  /// No description provided for @deleteCodeHint.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản đăng nhập bằng Google không có mật khẩu: bấm Gửi mã, rồi nhập mã 6 số trong email.'**
  String get deleteCodeHint;

  /// No description provided for @deleteCodeSent.
  ///
  /// In vi, this message translates to:
  /// **'Đã gửi mã tới {email}. Mã có hiệu lực 10 phút.'**
  String deleteCodeSent(String email);

  /// No description provided for @deleteSendCode.
  ///
  /// In vi, this message translates to:
  /// **'Gửi mã'**
  String get deleteSendCode;

  /// No description provided for @deleteResendCode.
  ///
  /// In vi, this message translates to:
  /// **'Gửi lại'**
  String get deleteResendCode;

  /// No description provided for @deleteCodeRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng nhập mã xác nhận gồm 6 chữ số.'**
  String get deleteCodeRequired;

  /// No description provided for @dialogClose.
  ///
  /// In vi, this message translates to:
  /// **'Đóng'**
  String get dialogClose;

  /// Lawyer home: the new-lawyer fee card while it runs (accountant-voucher.md § B8 L1).
  ///
  /// In vi, this message translates to:
  /// **'Ưu đãi thành viên mới: phí nền tảng chỉ {percent}%'**
  String newLawyerFeeCardTitle(String percent);

  /// No description provided for @newLawyerFeeCardBody.
  ///
  /// In vi, this message translates to:
  /// **'Khách thuê bạn trước {endsAt} được tính phí {percent}%, kể cả khi phiên diễn ra sau. Sau thời điểm đó phí là {standard}%.'**
  String newLawyerFeeCardBody(String percent, String endsAt, String standard);

  /// The new-lawyer fee card's countdown: whole days left, before hh:mm:ss.
  ///
  /// In vi, this message translates to:
  /// **'{n} ngày'**
  String newLawyerFeeDays(int n);

  /// Services: what the lawyer keeps of a price after the platform fee.
  ///
  /// In vi, this message translates to:
  /// **'Bạn nhận được {amount} ({keep})'**
  String newLawyerFeeYouReceive(String amount, String keep);

  /// Services: the same while the new-lawyer fee runs.
  ///
  /// In vi, this message translates to:
  /// **'Bạn nhận được {amount} ({keep}) đến {endsAt}, sau đó {after} ({afterKeep})'**
  String newLawyerFeeYouReceivePromo(
    String amount,
    String keep,
    String endsAt,
    String after,
    String afterKeep,
  );

  /// Earnings and consultation: the fee one consultation was charged.
  ///
  /// In vi, this message translates to:
  /// **'phí {percent}%'**
  String newLawyerFeeLabel(String percent);

  /// Earnings and consultation: a consultation hired while the new-lawyer fee ran.
  ///
  /// In vi, this message translates to:
  /// **'phí {percent}% · ưu đãi thành viên mới'**
  String newLawyerFeePromoLabel(String percent);

  /// Account menu and the voucher wallet's title.
  ///
  /// In vi, this message translates to:
  /// **'Ví voucher'**
  String get voucherWalletTitle;

  /// Voucher wallet: under the title.
  ///
  /// In vi, this message translates to:
  /// **'Voucher giảm giá khi thuê luật sư. Phần giảm do LegalMateVN chịu, luật sư vẫn nhận đủ. Chọn voucher ở bước xác nhận thuê.'**
  String get voucherWalletSubtitle;

  /// Voucher wallet: the code field.
  ///
  /// In vi, this message translates to:
  /// **'Có mã voucher?'**
  String get voucherCodeLabel;

  /// Voucher wallet: the code field's hint.
  ///
  /// In vi, this message translates to:
  /// **'Nhập mã, ví dụ LEGAL50K'**
  String get voucherCodeHint;

  /// Voucher wallet: saves the typed code.
  ///
  /// In vi, this message translates to:
  /// **'Lưu mã'**
  String get voucherSaveCode;

  /// Voucher wallet: a code was saved.
  ///
  /// In vi, this message translates to:
  /// **'Đã thêm voucher “{name}” vào ví.'**
  String voucherAdded(String name);

  /// Voucher wallet: saving a code failed.
  ///
  /// In vi, this message translates to:
  /// **'Không thêm được voucher.'**
  String get voucherAddError;

  /// Voucher wallet tab.
  ///
  /// In vi, this message translates to:
  /// **'Dùng được'**
  String get voucherTabAvailable;

  /// Voucher wallet tab.
  ///
  /// In vi, this message translates to:
  /// **'Đã dùng'**
  String get voucherTabUsed;

  /// Voucher wallet tab.
  ///
  /// In vi, this message translates to:
  /// **'Hết hạn'**
  String get voucherTabExpired;

  /// Voucher wallet: empty usable tab.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa có voucher nào dùng được. Có mã thì nhập ở trên.'**
  String get voucherEmptyAvailable;

  /// Voucher wallet: empty used tab.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa dùng voucher nào.'**
  String get voucherEmptyUsed;

  /// Voucher wallet: empty expired tab.
  ///
  /// In vi, this message translates to:
  /// **'Không có voucher nào hết hạn.'**
  String get voucherEmptyExpired;

  /// Voucher wallet: loading failed.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được voucher.'**
  String get voucherLoadError;

  /// Voucher card: above the discount.
  ///
  /// In vi, this message translates to:
  /// **'Giảm'**
  String get voucherDiscountWord;

  /// Voucher card: a percent voucher's cap.
  ///
  /// In vi, this message translates to:
  /// **'Giảm tối đa {amount}'**
  String voucherMaxDiscount(String amount);

  /// Voucher card: the cheapest service it applies to.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ từ {amount}'**
  String voucherMinPrice(String amount);

  /// Voucher card: only for scheduled consultations.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch'**
  String get voucherAppliesScheduled;

  /// Voucher card: only for instant consultations.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn ngay'**
  String get voucherAppliesInstant;

  /// Voucher card: only for a client's first booking.
  ///
  /// In vi, this message translates to:
  /// **'Lần thuê đầu tiên'**
  String get voucherFirstBooking;

  /// Voucher card: a usable voucher's end.
  ///
  /// In vi, this message translates to:
  /// **'Hạn dùng: {date}'**
  String voucherExpiresAt(String date);

  /// Voucher card: a voucher whose campaign has not started.
  ///
  /// In vi, this message translates to:
  /// **'Dùng được từ {date}'**
  String voucherStartsAt(String date);

  /// Voucher card: when it was used.
  ///
  /// In vi, this message translates to:
  /// **'Đã dùng lúc {date}'**
  String voucherUsedAt(String date);

  /// Voucher card: when it expired.
  ///
  /// In vi, this message translates to:
  /// **'Hết hạn lúc {date}'**
  String voucherExpiredAt(String date);

  /// Voucher card: handed out by LegalMateVN.
  ///
  /// In vi, this message translates to:
  /// **'Quà tặng từ LegalMateVN'**
  String get voucherSourceGranted;

  /// Voucher card: saved by typing its code.
  ///
  /// In vi, this message translates to:
  /// **'Đã lưu bằng mã {code}'**
  String voucherSourceCode(String code);

  /// Booking sheet: the voucher section's title.
  ///
  /// In vi, this message translates to:
  /// **'Voucher'**
  String get bookingVoucherTitle;

  /// Booking sheet: book without a voucher.
  ///
  /// In vi, this message translates to:
  /// **'Không dùng voucher'**
  String get bookingVoucherNone;

  /// Booking sheet: no usable voucher.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa có voucher nào dùng được.'**
  String get bookingVoucherEmpty;

  /// Booking sheet: the voucher list failed.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được voucher. Bạn vẫn thuê được, không kèm voucher.'**
  String get bookingVoucherLoadError;

  /// Booking sheet: the voucher with the biggest discount.
  ///
  /// In vi, this message translates to:
  /// **'Giảm nhiều nhất'**
  String get bookingVoucherBest;

  /// Booking sheet: save a typed voucher code.
  ///
  /// In vi, this message translates to:
  /// **'Thêm'**
  String get bookingVoucherAdd;

  /// Booking sheet: a voucher whose campaign ended.
  ///
  /// In vi, this message translates to:
  /// **'Chương trình đã kết thúc hoặc hết lượt'**
  String get bookingVoucherOver;

  /// Booking sheet: a scheduled-only / instant-only voucher.
  ///
  /// In vi, this message translates to:
  /// **'Không áp dụng cho hình thức này'**
  String get bookingVoucherMode;

  /// Booking sheet: a first-booking voucher, client already hired.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ cho lần thuê đầu tiên'**
  String get bookingVoucherFirstOnly;

  /// Booking sheet: the service is below the voucher's minimum.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ từ {amount} mới dùng được'**
  String bookingVoucherMinPrice(String amount);

  /// Booking sheet: total after the voucher.
  ///
  /// In vi, this message translates to:
  /// **'Cần thanh toán'**
  String get bookingVoucherToPay;

  /// Price before a voucher.
  ///
  /// In vi, this message translates to:
  /// **'Giá dịch vụ'**
  String get voucherServicePrice;

  /// A voucher's discount line.
  ///
  /// In vi, this message translates to:
  /// **'Giảm giá (voucher)'**
  String get voucherDiscount;

  /// A voucher's discount line, with its code.
  ///
  /// In vi, this message translates to:
  /// **'Giảm giá (voucher {name})'**
  String voucherDiscountNamed(String name);

  /// Earnings and consultation: the fee of a fee programme, with its name.
  ///
  /// In vi, this message translates to:
  /// **'phí {percent}% · {name}'**
  String feePromotionLabel(String percent, String name);

  /// Services: what the lawyer receives while a fee programme runs.
  ///
  /// In vi, this message translates to:
  /// **'Bạn nhận được {amount} ({keep}) theo chương trình “{name}” đến {endsAt}, sau đó {after} ({afterKeep})'**
  String feePromotionYouReceive(
    String amount,
    String keep,
    String name,
    String endsAt,
    String after,
    String afterKeep,
  );

  /// Services: the same for a programme with a per-lawyer limit.
  ///
  /// In vi, this message translates to:
  /// **'Bạn nhận được {amount} ({keep}) theo chương trình “{name}” đến {endsAt} (còn {remaining} phiên), sau đó {after} ({afterKeep})'**
  String feePromotionYouReceiveLimited(
    String amount,
    String keep,
    String name,
    String endsAt,
    int remaining,
    String after,
    String afterKeep,
  );

  /// Lawyer home: a fee programme the lawyer is in.
  ///
  /// In vi, this message translates to:
  /// **'Chương trình “{name}”: phí nền tảng chỉ {percent}%'**
  String feePromotionCardTitle(String name, String percent);

  /// Lawyer home: the programme's terms.
  ///
  /// In vi, this message translates to:
  /// **'Khách thuê bạn trước {endsAt} được tính phí {percent}%, kể cả khi phiên diễn ra sau. Sau đó phí là {standard}%.'**
  String feePromotionCardBody(String percent, String endsAt, String standard);

  /// Lawyer home: the programme's per-lawyer limit.
  ///
  /// In vi, this message translates to:
  /// **'Áp dụng cho tối đa {max} phiên của bạn, còn {remaining} phiên.'**
  String feePromotionCardLimit(int max, int remaining);

  /// Anchor, never shown. Hoàng (mobile-app.md §11): add new keys right above the zzBlockHoangEnd line.
  ///
  /// In vi, this message translates to:
  /// **''**
  String get zzBlockHoangEnd;

  /// No description provided for @minutes.
  ///
  /// In vi, this message translates to:
  /// **'{n} phút'**
  String minutes(int n);

  /// No description provided for @channelChatOnly.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ nhắn tin'**
  String get channelChatOnly;

  /// No description provided for @channelChatAndCall.
  ///
  /// In vi, this message translates to:
  /// **'Nhắn tin + gọi điện'**
  String get channelChatAndCall;

  /// No description provided for @instantBadge.
  ///
  /// In vi, this message translates to:
  /// **'Có tư vấn ngay'**
  String get instantBadge;

  /// No description provided for @work.
  ///
  /// In vi, this message translates to:
  /// **'Quá trình công tác'**
  String get work;

  /// No description provided for @education.
  ///
  /// In vi, this message translates to:
  /// **'Học vấn'**
  String get education;

  /// No description provided for @present.
  ///
  /// In vi, this message translates to:
  /// **'nay'**
  String get present;

  /// No description provided for @reviewsTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá của khách hàng'**
  String get reviewsTitle;

  /// No description provided for @reviewsEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có đánh giá nào. Đánh giá chỉ được gửi sau khi phiên tư vấn hoàn thành.'**
  String get reviewsEmpty;

  /// No description provided for @reviewsSeeAll.
  ///
  /// In vi, this message translates to:
  /// **'Xem tất cả đánh giá ({count})'**
  String reviewsSeeAll(int count);

  /// No description provided for @reviewsCount.
  ///
  /// In vi, this message translates to:
  /// **'{count} đánh giá'**
  String reviewsCount(int count);

  /// No description provided for @reviewsPageTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đánh giá'**
  String get reviewsPageTitle;

  /// No description provided for @reviewsSatisfied.
  ///
  /// In vi, this message translates to:
  /// **'{percent}% khách hài lòng (4–5 sao)'**
  String reviewsSatisfied(int percent);

  /// No description provided for @reviewsFilterAll.
  ///
  /// In vi, this message translates to:
  /// **'Tất cả'**
  String get reviewsFilterAll;

  /// No description provided for @reviewsFilterWithComment.
  ///
  /// In vi, this message translates to:
  /// **'Có nhận xét'**
  String get reviewsFilterWithComment;

  /// No description provided for @reviewsFilterStars.
  ///
  /// In vi, this message translates to:
  /// **'Sao'**
  String get reviewsFilterStars;

  /// No description provided for @reviewsStarsTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lọc theo số sao'**
  String get reviewsStarsTitle;

  /// No description provided for @reviewsStarOption.
  ///
  /// In vi, this message translates to:
  /// **'{count} sao'**
  String reviewsStarOption(int count);

  /// No description provided for @reviewsSortNewest.
  ///
  /// In vi, this message translates to:
  /// **'Mới nhất'**
  String get reviewsSortNewest;

  /// No description provided for @reviewsSortHighest.
  ///
  /// In vi, this message translates to:
  /// **'Điểm cao'**
  String get reviewsSortHighest;

  /// No description provided for @reviewsSortLowest.
  ///
  /// In vi, this message translates to:
  /// **'Điểm thấp'**
  String get reviewsSortLowest;

  /// No description provided for @reviewsSearchHint.
  ///
  /// In vi, this message translates to:
  /// **'Tìm trong nhận xét của khách'**
  String get reviewsSearchHint;

  /// No description provided for @reviewsNoMatchTitle.
  ///
  /// In vi, this message translates to:
  /// **'Không có đánh giá phù hợp'**
  String get reviewsNoMatchTitle;

  /// No description provided for @reviewsNoMatchBody.
  ///
  /// In vi, this message translates to:
  /// **'Thử bỏ bớt bộ lọc hoặc đổi từ khoá.'**
  String get reviewsNoMatchBody;

  /// No description provided for @reviewsService.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ: {name}'**
  String reviewsService(String name);

  /// No description provided for @reviewsReadMore.
  ///
  /// In vi, this message translates to:
  /// **'Xem thêm'**
  String get reviewsReadMore;

  /// No description provided for @reviewsReadLess.
  ///
  /// In vi, this message translates to:
  /// **'Thu gọn'**
  String get reviewsReadLess;

  /// No description provided for @anonymousReviewer.
  ///
  /// In vi, this message translates to:
  /// **'Người dùng ẩn danh'**
  String get anonymousReviewer;

  /// No description provided for @priceFromLabel.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ từ'**
  String get priceFromLabel;

  /// No description provided for @bookConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch tư vấn'**
  String get bookConsultation;

  /// No description provided for @bookingComingSoon.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch trên app sẽ có ở bản cập nhật sau. Hiện bạn có thể đặt trên web.'**
  String get bookingComingSoon;

  /// No description provided for @assistantSignIn.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập để hỏi Trợ lý AI và xem lại các cuộc trò chuyện.'**
  String get assistantSignIn;

  /// No description provided for @assistantGreeting.
  ///
  /// In vi, this message translates to:
  /// **'Xin chào {name}'**
  String assistantGreeting(String name);

  /// No description provided for @assistantWelcome.
  ///
  /// In vi, this message translates to:
  /// **'Tôi có thể giúp gì cho bạn về các vấn đề pháp lý hôm nay?'**
  String get assistantWelcome;

  /// No description provided for @tryAsking.
  ///
  /// In vi, this message translates to:
  /// **'Thử hỏi'**
  String get tryAsking;

  /// No description provided for @suggestionQuestion.
  ///
  /// In vi, this message translates to:
  /// **'Pháp luật quy định thế nào về {title}?'**
  String suggestionQuestion(String title);

  /// No description provided for @suggestionCrimeQuestion.
  ///
  /// In vi, this message translates to:
  /// **'{title} bị xử lý thế nào?'**
  String suggestionCrimeQuestion(String title);

  /// No description provided for @assistantPlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Hỏi tôi bất cứ điều gì...'**
  String get assistantPlaceholder;

  /// No description provided for @aiDisclaimer.
  ///
  /// In vi, this message translates to:
  /// **'AI có thể tạo ra thông tin không chính xác. Hãy xác minh các thông tin quan trọng.'**
  String get aiDisclaimer;

  /// No description provided for @send.
  ///
  /// In vi, this message translates to:
  /// **'Gửi'**
  String get send;

  /// No description provided for @stopAnswer.
  ///
  /// In vi, this message translates to:
  /// **'Dừng trả lời'**
  String get stopAnswer;

  /// No description provided for @newChat.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc trò chuyện mới'**
  String get newChat;

  /// No description provided for @noChats.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có cuộc trò chuyện nào.'**
  String get noChats;

  /// No description provided for @pinnedChats.
  ///
  /// In vi, this message translates to:
  /// **'Đã ghim'**
  String get pinnedChats;

  /// No description provided for @recentChats.
  ///
  /// In vi, this message translates to:
  /// **'Gần đây'**
  String get recentChats;

  /// No description provided for @untitledChat.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc trò chuyện mới'**
  String get untitledChat;

  /// No description provided for @deleteChatHint.
  ///
  /// In vi, this message translates to:
  /// **'Nhấn giữ một cuộc trò chuyện để xoá.'**
  String get deleteChatHint;

  /// No description provided for @deleteChatTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xoá cuộc trò chuyện?'**
  String get deleteChatTitle;

  /// No description provided for @deleteChatBody.
  ///
  /// In vi, this message translates to:
  /// **'\"{title}\" sẽ bị xoá vĩnh viễn.'**
  String deleteChatBody(String title);

  /// No description provided for @delete.
  ///
  /// In vi, this message translates to:
  /// **'Xoá'**
  String get delete;

  /// No description provided for @thinking.
  ///
  /// In vi, this message translates to:
  /// **'Đang suy nghĩ...'**
  String get thinking;

  /// No description provided for @answering.
  ///
  /// In vi, this message translates to:
  /// **'Đang trả lời...'**
  String get answering;

  /// No description provided for @answerError.
  ///
  /// In vi, this message translates to:
  /// **'Không nhận được câu trả lời. Vui lòng thử lại.'**
  String get answerError;

  /// No description provided for @sources.
  ///
  /// In vi, this message translates to:
  /// **'Nguồn'**
  String get sources;

  /// No description provided for @suggestAreaTitle.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư {area} có thể giúp bạn'**
  String suggestAreaTitle(String area);

  /// No description provided for @suggestTopTitle.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư được đánh giá cao có thể giúp bạn'**
  String get suggestTopTitle;

  /// No description provided for @suggestSeeArea.
  ///
  /// In vi, this message translates to:
  /// **'Xem tất cả luật sư {area}'**
  String suggestSeeArea(String area);

  /// No description provided for @suggestSeeAll.
  ///
  /// In vi, this message translates to:
  /// **'Tìm luật sư'**
  String get suggestSeeAll;

  /// No description provided for @draftTitle.
  ///
  /// In vi, this message translates to:
  /// **'Form đặt lịch đã điền sẵn'**
  String get draftTitle;

  /// No description provided for @draftInstant.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn ngay, khi luật sư nhận'**
  String get draftInstant;

  /// No description provided for @draftOpenProfile.
  ///
  /// In vi, this message translates to:
  /// **'Xem hồ sơ luật sư'**
  String get draftOpenProfile;

  /// No description provided for @accountSignInTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản của bạn'**
  String get accountSignInTitle;

  /// No description provided for @assistantSignInTitle.
  ///
  /// In vi, this message translates to:
  /// **'Trợ lý AI pháp luật'**
  String get assistantSignInTitle;

  /// No description provided for @authHello.
  ///
  /// In vi, this message translates to:
  /// **'xin chào!'**
  String get authHello;

  /// No description provided for @sessionEndedTitle.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đã bị đăng xuất'**
  String get sessionEndedTitle;

  /// No description provided for @sessionEndedSignIn.
  ///
  /// In vi, this message translates to:
  /// **'Đăng nhập lại'**
  String get sessionEndedSignIn;

  /// No description provided for @authGreeting.
  ///
  /// In vi, this message translates to:
  /// **'Chào mừng\nbạn quay lại,'**
  String get authGreeting;

  /// No description provided for @createAccount.
  ///
  /// In vi, this message translates to:
  /// **'Tạo tài khoản mới'**
  String get createAccount;

  /// No description provided for @changePassword.
  ///
  /// In vi, this message translates to:
  /// **'Đổi mật khẩu'**
  String get changePassword;

  /// No description provided for @chatHistory.
  ///
  /// In vi, this message translates to:
  /// **'Lịch sử trò chuyện'**
  String get chatHistory;

  /// No description provided for @comingSoonShort.
  ///
  /// In vi, this message translates to:
  /// **'Sắp có'**
  String get comingSoonShort;

  /// No description provided for @comingSoonTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đang được xây dựng'**
  String get comingSoonTitle;

  /// No description provided for @consultationsDone.
  ///
  /// In vi, this message translates to:
  /// **'Phiên đã tư vấn'**
  String get consultationsDone;

  /// No description provided for @draftService.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ'**
  String get draftService;

  /// No description provided for @draftDuration.
  ///
  /// In vi, this message translates to:
  /// **'Thời lượng'**
  String get draftDuration;

  /// No description provided for @draftPrice.
  ///
  /// In vi, this message translates to:
  /// **'Chi phí'**
  String get draftPrice;

  /// No description provided for @draftTime.
  ///
  /// In vi, this message translates to:
  /// **'Thời gian'**
  String get draftTime;

  /// No description provided for @editProfile.
  ///
  /// In vi, this message translates to:
  /// **'Chỉnh sửa thông tin'**
  String get editProfile;

  /// No description provided for @emailVerified.
  ///
  /// In vi, this message translates to:
  /// **'Email đã xác thực'**
  String get emailVerified;

  /// No description provided for @forgotPasswordHeading.
  ///
  /// In vi, this message translates to:
  /// **'Lấy lại mật khẩu'**
  String get forgotPasswordHeading;

  /// No description provided for @homeBannerAiTitle.
  ///
  /// In vi, this message translates to:
  /// **'Hỏi luật cùng AI\nTrích dẫn rõ ràng'**
  String get homeBannerAiTitle;

  /// No description provided for @homeBannerAiBody.
  ///
  /// In vi, this message translates to:
  /// **'Trợ lý AI trả lời 24/7, dẫn đúng điều luật để bạn tự kiểm chứng.'**
  String get homeBannerAiBody;

  /// No description provided for @homeBannerLawyersTitle.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư uy tín\nLuôn đồng hành'**
  String get homeBannerLawyersTitle;

  /// No description provided for @homeBannerLegalBody.
  ///
  /// In vi, this message translates to:
  /// **'Hỏi AI tra cứu luật hoặc chọn luật sư phù hợp để được tư vấn.'**
  String get homeBannerLegalBody;

  /// No description provided for @homeBannerLawyersBody.
  ///
  /// In vi, this message translates to:
  /// **'Luật sư đã xác minh, có đánh giá thật từ khách hàng.'**
  String get homeBannerLawyersBody;

  /// No description provided for @homeBannerCallTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn qua video\nRiêng tư, an toàn'**
  String get homeBannerCallTitle;

  /// No description provided for @homeBannerBookTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch hẹn\nChủ động thời gian'**
  String get homeBannerBookTitle;

  /// No description provided for @homeBannerBookBody.
  ///
  /// In vi, this message translates to:
  /// **'Chọn giờ trống của luật sư, nhận nhắc lịch và xác nhận ngay trong app.'**
  String get homeBannerBookBody;

  /// No description provided for @homeBannerCallBody.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lịch, nhắn tin và gọi video ngay trong ứng dụng, thanh toán qua ví.'**
  String get homeBannerCallBody;

  /// No description provided for @homeBannerFindLawyer.
  ///
  /// In vi, this message translates to:
  /// **'Tìm luật sư'**
  String get homeBannerFindLawyer;

  /// No description provided for @homePromoTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tư vấn pháp lý\ngọn trong 1 chạm'**
  String get homePromoTitle;

  /// No description provided for @homeSearchHint.
  ///
  /// In vi, this message translates to:
  /// **'Tìm luật sư, lĩnh vực...'**
  String get homeSearchHint;

  /// No description provided for @lawyerHello.
  ///
  /// In vi, this message translates to:
  /// **'Chào LS. {name}'**
  String lawyerHello(String name);

  /// No description provided for @lawyerProfileTitle.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ luật sư'**
  String get lawyerProfileTitle;

  /// No description provided for @lawyerSchedule.
  ///
  /// In vi, this message translates to:
  /// **'Lịch rảnh'**
  String get lawyerSchedule;

  /// No description provided for @lawyerServices.
  ///
  /// In vi, this message translates to:
  /// **'Dịch vụ'**
  String get lawyerServices;

  /// No description provided for @lawyersEmptyHint.
  ///
  /// In vi, this message translates to:
  /// **'Thử bỏ bớt bộ lọc hoặc tìm theo tên khác.'**
  String get lawyersEmptyHint;

  /// No description provided for @notAcceptingShort.
  ///
  /// In vi, this message translates to:
  /// **'Tạm ngưng nhận yêu cầu'**
  String get notAcceptingShort;

  /// No description provided for @notifications.
  ///
  /// In vi, this message translates to:
  /// **'Thông báo'**
  String get notifications;

  /// No description provided for @personalInfo.
  ///
  /// In vi, this message translates to:
  /// **'Thông tin cá nhân'**
  String get personalInfo;

  /// No description provided for @profileApproved.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ đã được duyệt'**
  String get profileApproved;

  /// No description provided for @profileApprovedHint.
  ///
  /// In vi, this message translates to:
  /// **'Khách hàng đang thấy hồ sơ và đặt lịch với bạn.'**
  String get profileApprovedHint;

  /// No description provided for @profilePending.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ đang chờ duyệt'**
  String get profilePending;

  /// No description provided for @profilePendingHint.
  ///
  /// In vi, this message translates to:
  /// **'LegalMateVN đang kiểm tra chứng chỉ và giấy tờ của bạn.'**
  String get profilePendingHint;

  /// No description provided for @profileRejected.
  ///
  /// In vi, this message translates to:
  /// **'Hồ sơ bị từ chối'**
  String get profileRejected;

  /// No description provided for @profileRejectedHint.
  ///
  /// In vi, this message translates to:
  /// **'Hãy cập nhật hồ sơ theo góp ý rồi gửi duyệt lại.'**
  String get profileRejectedHint;

  /// No description provided for @profileDraft.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn thiện hồ sơ hành nghề'**
  String get profileDraft;

  /// No description provided for @profileDraftHint.
  ///
  /// In vi, this message translates to:
  /// **'Điền thông tin, tải giấy tờ rồi gửi duyệt để nhận khách.'**
  String get profileDraftHint;

  /// No description provided for @reviewsEmptyTitle.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có đánh giá'**
  String get reviewsEmptyTitle;

  /// No description provided for @ruleLength.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu ít nhất 8 ký tự'**
  String get ruleLength;

  /// No description provided for @ruleLowercase.
  ///
  /// In vi, this message translates to:
  /// **'Có chứa chữ thường'**
  String get ruleLowercase;

  /// No description provided for @ruleUppercase.
  ///
  /// In vi, this message translates to:
  /// **'Có chứa chữ hoa'**
  String get ruleUppercase;

  /// No description provided for @ruleDigit.
  ///
  /// In vi, this message translates to:
  /// **'Có chứa chữ số'**
  String get ruleDigit;

  /// No description provided for @ruleSpecial.
  ///
  /// In vi, this message translates to:
  /// **'Có chứa ký tự đặc biệt'**
  String get ruleSpecial;

  /// No description provided for @settings.
  ///
  /// In vi, this message translates to:
  /// **'Cài đặt'**
  String get settings;

  /// No description provided for @signInPromptTitle.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa đăng nhập'**
  String get signInPromptTitle;

  /// No description provided for @sortBy.
  ///
  /// In vi, this message translates to:
  /// **'Sắp xếp theo'**
  String get sortBy;

  /// No description provided for @tabAssistantShort.
  ///
  /// In vi, this message translates to:
  /// **'Trợ lý AI'**
  String get tabAssistantShort;

  /// No description provided for @tabOverview.
  ///
  /// In vi, this message translates to:
  /// **'Tổng quan'**
  String get tabOverview;

  /// No description provided for @walletBalance.
  ///
  /// In vi, this message translates to:
  /// **'Số dư ví'**
  String get walletBalance;

  /// No description provided for @tabConsultationsShort.
  ///
  /// In vi, this message translates to:
  /// **'Lịch hẹn'**
  String get tabConsultationsShort;

  /// No description provided for @attach.
  ///
  /// In vi, this message translates to:
  /// **'Đính kèm'**
  String get attach;

  /// No description provided for @attachFile.
  ///
  /// In vi, this message translates to:
  /// **'Đính kèm tệp'**
  String get attachFile;

  /// No description provided for @attachFileHint.
  ///
  /// In vi, this message translates to:
  /// **'PDF, Word (.docx), TXT, tối đa 10 MB'**
  String get attachFileHint;

  /// No description provided for @attachImage.
  ///
  /// In vi, this message translates to:
  /// **'Đính kèm hình ảnh'**
  String get attachImage;

  /// No description provided for @attachImageHint.
  ///
  /// In vi, this message translates to:
  /// **'JPG, PNG, WEBP, GIF, tối đa 10 MB'**
  String get attachImageHint;

  /// No description provided for @takePhoto.
  ///
  /// In vi, this message translates to:
  /// **'Chụp ảnh'**
  String get takePhoto;

  /// No description provided for @attachmentLimitHit.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ được đính kèm tối đa {max} tệp mỗi tin nhắn.'**
  String attachmentLimitHit(int max);

  /// No description provided for @attachmentOpenError.
  ///
  /// In vi, this message translates to:
  /// **'Không mở được tệp đính kèm này.'**
  String get attachmentOpenError;

  /// No description provided for @attachmentPickError.
  ///
  /// In vi, this message translates to:
  /// **'Không lấy được tệp. Hãy cấp quyền truy cập rồi thử lại.'**
  String get attachmentPickError;

  /// No description provided for @attachmentReady.
  ///
  /// In vi, this message translates to:
  /// **'Đã sẵn sàng'**
  String get attachmentReady;

  /// No description provided for @attachmentUploadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được tệp lên'**
  String get attachmentUploadError;

  /// No description provided for @attachmentUploading.
  ///
  /// In vi, this message translates to:
  /// **'Đang tải lên...'**
  String get attachmentUploading;

  /// No description provided for @removeAttachment.
  ///
  /// In vi, this message translates to:
  /// **'Bỏ đính kèm'**
  String get removeAttachment;

  /// No description provided for @chatTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tên cuộc trò chuyện'**
  String get chatTitle;

  /// No description provided for @copy.
  ///
  /// In vi, this message translates to:
  /// **'Sao chép'**
  String get copy;

  /// No description provided for @exportDownload.
  ///
  /// In vi, this message translates to:
  /// **'Lưu / chia sẻ file Word'**
  String get exportDownload;

  /// No description provided for @exportView.
  ///
  /// In vi, this message translates to:
  /// **'Xem file Word'**
  String get exportView;

  /// No description provided for @exportError.
  ///
  /// In vi, this message translates to:
  /// **'Không tạo được file Word. Vui lòng thử lại.'**
  String get exportError;

  /// No description provided for @exportExcel.
  ///
  /// In vi, this message translates to:
  /// **'Lưu / chia sẻ file Excel'**
  String get exportExcel;

  /// No description provided for @exportExcelError.
  ///
  /// In vi, this message translates to:
  /// **'Không tạo được file Excel. Vui lòng thử lại.'**
  String get exportExcelError;

  /// No description provided for @moreOptions.
  ///
  /// In vi, this message translates to:
  /// **'Tuỳ chọn khác'**
  String get moreOptions;

  /// No description provided for @feedbackGood.
  ///
  /// In vi, this message translates to:
  /// **'Câu trả lời tốt'**
  String get feedbackGood;

  /// No description provided for @feedbackBad.
  ///
  /// In vi, this message translates to:
  /// **'Câu trả lời chưa tốt'**
  String get feedbackBad;

  /// No description provided for @feedbackReasonTitle.
  ///
  /// In vi, this message translates to:
  /// **'Câu trả lời chưa tốt ở đâu?'**
  String get feedbackReasonTitle;

  /// No description provided for @feedbackReasonDescription.
  ///
  /// In vi, this message translates to:
  /// **'Không bắt buộc. Góp ý giúp trợ lý trả lời tốt hơn.'**
  String get feedbackReasonDescription;

  /// No description provided for @feedbackReasonWrong.
  ///
  /// In vi, this message translates to:
  /// **'Sai thông tin'**
  String get feedbackReasonWrong;

  /// No description provided for @feedbackReasonOutdated.
  ///
  /// In vi, this message translates to:
  /// **'Luật đã cũ'**
  String get feedbackReasonOutdated;

  /// No description provided for @feedbackReasonIncomplete.
  ///
  /// In vi, this message translates to:
  /// **'Thiếu ý'**
  String get feedbackReasonIncomplete;

  /// No description provided for @feedbackReasonOffTopic.
  ///
  /// In vi, this message translates to:
  /// **'Không đúng câu hỏi'**
  String get feedbackReasonOffTopic;

  /// No description provided for @feedbackReasonHardToRead.
  ///
  /// In vi, this message translates to:
  /// **'Khó hiểu'**
  String get feedbackReasonHardToRead;

  /// No description provided for @feedbackReasonOther.
  ///
  /// In vi, this message translates to:
  /// **'Khác'**
  String get feedbackReasonOther;

  /// No description provided for @feedbackReasonPlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Thêm chi tiết (tuỳ chọn)'**
  String get feedbackReasonPlaceholder;

  /// No description provided for @feedbackSkip.
  ///
  /// In vi, this message translates to:
  /// **'Bỏ qua'**
  String get feedbackSkip;

  /// No description provided for @feedbackSend.
  ///
  /// In vi, this message translates to:
  /// **'Gửi'**
  String get feedbackSend;

  /// No description provided for @feedbackError.
  ///
  /// In vi, this message translates to:
  /// **'Không lưu được đánh giá. Vui lòng thử lại.'**
  String get feedbackError;

  /// No description provided for @noChatResults.
  ///
  /// In vi, this message translates to:
  /// **'Không tìm thấy cuộc trò chuyện nào.'**
  String get noChatResults;

  /// No description provided for @openSourceDocument.
  ///
  /// In vi, this message translates to:
  /// **'Mở văn bản gốc'**
  String get openSourceDocument;

  /// No description provided for @webSource.
  ///
  /// In vi, this message translates to:
  /// **'Nguồn web'**
  String get webSource;

  /// No description provided for @openWebSource.
  ///
  /// In vi, this message translates to:
  /// **'Mở trang gốc'**
  String get openWebSource;

  /// No description provided for @webSourceNote.
  ///
  /// In vi, this message translates to:
  /// **'Thông tin này được tìm trên web, không phải từ cơ sở dữ liệu văn bản luật của LegalMateVN. Hãy kiểm tra lại hiệu lực văn bản trước khi áp dụng.'**
  String get webSourceNote;

  /// No description provided for @sourceDocument.
  ///
  /// In vi, this message translates to:
  /// **'Văn bản nguồn'**
  String get sourceDocument;

  /// No description provided for @pin.
  ///
  /// In vi, this message translates to:
  /// **'Ghim'**
  String get pin;

  /// No description provided for @unpin.
  ///
  /// In vi, this message translates to:
  /// **'Bỏ ghim'**
  String get unpin;

  /// No description provided for @rename.
  ///
  /// In vi, this message translates to:
  /// **'Đổi tên'**
  String get rename;

  /// No description provided for @save.
  ///
  /// In vi, this message translates to:
  /// **'Lưu'**
  String get save;

  /// No description provided for @searchChats.
  ///
  /// In vi, this message translates to:
  /// **'Tìm cuộc trò chuyện...'**
  String get searchChats;

  /// No description provided for @sessionsHint.
  ///
  /// In vi, this message translates to:
  /// **'Nhấn giữ rồi kéo để sắp xếp. Bấm ⋯ để đổi tên, ghim hoặc xoá.'**
  String get sessionsHint;

  /// No description provided for @thinkingLevel.
  ///
  /// In vi, this message translates to:
  /// **'Mức độ suy nghĩ'**
  String get thinkingLevel;

  /// No description provided for @thinkingLevelMostUsed.
  ///
  /// In vi, this message translates to:
  /// **'Được nhiều người tin dùng'**
  String get thinkingLevelMostUsed;

  /// No description provided for @voiceStart.
  ///
  /// In vi, this message translates to:
  /// **'Nhập bằng giọng nói'**
  String get voiceStart;

  /// No description provided for @voiceStop.
  ///
  /// In vi, this message translates to:
  /// **'Dừng ghi âm'**
  String get voiceStop;

  /// No description provided for @voiceListening.
  ///
  /// In vi, this message translates to:
  /// **'Đang nghe...'**
  String get voiceListening;

  /// No description provided for @voiceUnavailable.
  ///
  /// In vi, this message translates to:
  /// **'Điện thoại này chưa hỗ trợ nhận dạng giọng nói.'**
  String get voiceUnavailable;

  /// No description provided for @voicePermissionDenied.
  ///
  /// In vi, this message translates to:
  /// **'Không có quyền dùng micro. Hãy cấp quyền micro cho LegalMateVN rồi thử lại.'**
  String get voicePermissionDenied;

  /// No description provided for @voiceError.
  ///
  /// In vi, this message translates to:
  /// **'Không nhận diện được giọng nói. Vui lòng thử lại.'**
  String get voiceError;

  /// No description provided for @accountInfo.
  ///
  /// In vi, this message translates to:
  /// **'Thông tin tài khoản'**
  String get accountInfo;

  /// No description provided for @accountStatus.
  ///
  /// In vi, this message translates to:
  /// **'Trạng thái'**
  String get accountStatus;

  /// No description provided for @accountCreatedAt.
  ///
  /// In vi, this message translates to:
  /// **'Ngày tạo tài khoản'**
  String get accountCreatedAt;

  /// No description provided for @statusActive.
  ///
  /// In vi, this message translates to:
  /// **'Đang hoạt động'**
  String get statusActive;

  /// No description provided for @statusLocked.
  ///
  /// In vi, this message translates to:
  /// **'Đã khoá'**
  String get statusLocked;

  /// No description provided for @appearance.
  ///
  /// In vi, this message translates to:
  /// **'Giao diện'**
  String get appearance;

  /// No description provided for @language.
  ///
  /// In vi, this message translates to:
  /// **'Ngôn ngữ'**
  String get language;

  /// No description provided for @followPhone.
  ///
  /// In vi, this message translates to:
  /// **'Theo máy'**
  String get followPhone;

  /// No description provided for @themeLight.
  ///
  /// In vi, this message translates to:
  /// **'Sáng'**
  String get themeLight;

  /// No description provided for @themeDark.
  ///
  /// In vi, this message translates to:
  /// **'Tối'**
  String get themeDark;

  /// No description provided for @avatarHint.
  ///
  /// In vi, this message translates to:
  /// **'JPEG, PNG hoặc WEBP, tối đa 3 MB'**
  String get avatarHint;

  /// No description provided for @avatarInvalidType.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ chấp nhận ảnh JPEG, PNG, hoặc WEBP.'**
  String get avatarInvalidType;

  /// No description provided for @avatarTooLarge.
  ///
  /// In vi, this message translates to:
  /// **'Ảnh đại diện tối đa 3MB.'**
  String get avatarTooLarge;

  /// No description provided for @changeAvatar.
  ///
  /// In vi, this message translates to:
  /// **'Đổi ảnh đại diện'**
  String get changeAvatar;

  /// No description provided for @viewPhoto.
  ///
  /// In vi, this message translates to:
  /// **'Xem ảnh'**
  String get viewPhoto;

  /// No description provided for @removeAvatar.
  ///
  /// In vi, this message translates to:
  /// **'Xoá ảnh đại diện'**
  String get removeAvatar;

  /// No description provided for @chooseFromGallery.
  ///
  /// In vi, this message translates to:
  /// **'Chọn từ thư viện ảnh'**
  String get chooseFromGallery;

  /// No description provided for @saveChanges.
  ///
  /// In vi, this message translates to:
  /// **'Lưu thay đổi'**
  String get saveChanges;

  /// No description provided for @profileSaved.
  ///
  /// In vi, this message translates to:
  /// **'Cập nhật thông tin thành công.'**
  String get profileSaved;

  /// No description provided for @changePasswordHeading.
  ///
  /// In vi, this message translates to:
  /// **'Thiết lập mật khẩu mới'**
  String get changePasswordHeading;

  /// No description provided for @changePasswordHint.
  ///
  /// In vi, this message translates to:
  /// **'Sau khi đổi, các thiết bị khác sẽ bị đăng xuất.'**
  String get changePasswordHint;

  /// No description provided for @currentPassword.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu hiện tại'**
  String get currentPassword;

  /// No description provided for @newPassword.
  ///
  /// In vi, this message translates to:
  /// **'Mật khẩu mới'**
  String get newPassword;

  /// No description provided for @passwordChanged.
  ///
  /// In vi, this message translates to:
  /// **'Đổi mật khẩu thành công.'**
  String get passwordChanged;

  /// No description provided for @done.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn thành'**
  String get done;

  /// No description provided for @deleteAccount.
  ///
  /// In vi, this message translates to:
  /// **'Xoá tài khoản'**
  String get deleteAccount;

  /// No description provided for @deleteAccountHeading.
  ///
  /// In vi, this message translates to:
  /// **'Bạn muốn xoá tài khoản?'**
  String get deleteAccountHeading;

  /// No description provided for @deleteAccountWarning.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản sẽ bị khoá ngay và bị xoá vĩnh viễn sau {days} ngày, kèm toàn bộ lịch sử trò chuyện và hồ sơ luật sư (nếu có). Trong thời gian đó, chỉ quản trị viên mới khôi phục được.'**
  String deleteAccountWarning(int days);

  /// No description provided for @deleteAccountConfirmTitle.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chắc chắn muốn xoá tài khoản?'**
  String get deleteAccountConfirmTitle;

  /// No description provided for @deleteAccountConfirmBody.
  ///
  /// In vi, this message translates to:
  /// **'Bạn sẽ bị đăng xuất ngay sau khi xoá.'**
  String get deleteAccountConfirmBody;

  /// No description provided for @deleteAccountError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể xoá tài khoản.'**
  String get deleteAccountError;

  /// No description provided for @deleteReasonLabel.
  ///
  /// In vi, this message translates to:
  /// **'Vì sao bạn muốn xoá tài khoản?'**
  String get deleteReasonLabel;

  /// No description provided for @deleteReasonRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng chọn lý do xoá tài khoản.'**
  String get deleteReasonRequired;

  /// No description provided for @deleteNoteLabel.
  ///
  /// In vi, this message translates to:
  /// **'Lý do khác'**
  String get deleteNoteLabel;

  /// No description provided for @deleteNotePlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Cho chúng tôi biết lý do của bạn...'**
  String get deleteNotePlaceholder;

  /// No description provided for @deleteNoteRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng ghi rõ lý do khác.'**
  String get deleteNoteRequired;

  /// No description provided for @deletePasswordHint.
  ///
  /// In vi, this message translates to:
  /// **'Nhập mật khẩu để xác nhận'**
  String get deletePasswordHint;

  /// No description provided for @reasonNoLongerNeeded.
  ///
  /// In vi, this message translates to:
  /// **'Không còn nhu cầu sử dụng'**
  String get reasonNoLongerNeeded;

  /// No description provided for @reasonFoundAlternative.
  ///
  /// In vi, this message translates to:
  /// **'Đã dùng dịch vụ khác'**
  String get reasonFoundAlternative;

  /// No description provided for @reasonPoorExperience.
  ///
  /// In vi, this message translates to:
  /// **'Trải nghiệm chưa tốt'**
  String get reasonPoorExperience;

  /// No description provided for @reasonPrivacyConcern.
  ///
  /// In vi, this message translates to:
  /// **'Lo ngại về quyền riêng tư'**
  String get reasonPrivacyConcern;

  /// No description provided for @reasonOther.
  ///
  /// In vi, this message translates to:
  /// **'Lý do khác'**
  String get reasonOther;

  /// No description provided for @blockerWalletBalance.
  ///
  /// In vi, this message translates to:
  /// **'Ví vẫn còn tiền.'**
  String get blockerWalletBalance;

  /// No description provided for @blockerPendingWithdrawal.
  ///
  /// In vi, this message translates to:
  /// **'Còn lệnh rút tiền đang chờ duyệt.'**
  String get blockerPendingWithdrawal;

  /// No description provided for @blockerActiveConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Còn phiên tư vấn chưa kết thúc.'**
  String get blockerActiveConsultation;

  /// No description provided for @markAllRead.
  ///
  /// In vi, this message translates to:
  /// **'Đánh dấu đã đọc'**
  String get markAllRead;

  /// No description provided for @notificationsEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có thông báo nào'**
  String get notificationsEmpty;

  /// No description provided for @settingsHint.
  ///
  /// In vi, this message translates to:
  /// **'Ngôn ngữ, giao diện sáng/tối'**
  String get settingsHint;

  /// No description provided for @walletTitle.
  ///
  /// In vi, this message translates to:
  /// **'Ví của tôi'**
  String get walletTitle;

  /// No description provided for @walletTopupTitle.
  ///
  /// In vi, this message translates to:
  /// **'Nạp tiền'**
  String get walletTopupTitle;

  /// No description provided for @topupResultTitle.
  ///
  /// In vi, this message translates to:
  /// **'Kết quả nạp tiền'**
  String get topupResultTitle;

  /// No description provided for @withdrawTitle.
  ///
  /// In vi, this message translates to:
  /// **'Rút tiền'**
  String get withdrawTitle;

  /// No description provided for @bankAccountsTitle.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản ngân hàng'**
  String get bankAccountsTitle;

  /// No description provided for @callTitle.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc gọi'**
  String get callTitle;

  /// No description provided for @walletAvailable.
  ///
  /// In vi, this message translates to:
  /// **'Số dư khả dụng'**
  String get walletAvailable;

  /// No description provided for @walletAvailableHint.
  ///
  /// In vi, this message translates to:
  /// **'Dùng để thanh toán phiên tư vấn và rút về tài khoản ngân hàng.'**
  String get walletAvailableHint;

  /// No description provided for @walletPending.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ đối soát'**
  String get walletPending;

  /// No description provided for @walletPendingHint.
  ///
  /// In vi, this message translates to:
  /// **'Thu nhập từ phiên tư vấn đã hoàn thành, chuyển sang số dư khả dụng khi hết thời gian khiếu nại.'**
  String get walletPendingHint;

  /// No description provided for @walletPendingBadge.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ'**
  String get walletPendingBadge;

  /// No description provided for @walletHistoryTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lịch sử giao dịch'**
  String get walletHistoryTitle;

  /// No description provided for @walletEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có giao dịch nào'**
  String get walletEmpty;

  /// No description provided for @walletLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không thể tải thông tin ví.'**
  String get walletLoadError;

  /// No description provided for @walletBalanceAfter.
  ///
  /// In vi, this message translates to:
  /// **'Số dư: {amount}'**
  String walletBalanceAfter(String amount);

  /// No description provided for @walletPendingAfter.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ: {amount}'**
  String walletPendingAfter(String amount);

  /// No description provided for @walletTypeTopup.
  ///
  /// In vi, this message translates to:
  /// **'Nạp tiền'**
  String get walletTypeTopup;

  /// No description provided for @walletTypeConsultationHold.
  ///
  /// In vi, this message translates to:
  /// **'Thanh toán phiên tư vấn'**
  String get walletTypeConsultationHold;

  /// No description provided for @walletTypeConsultationRefund.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn tiền phiên tư vấn'**
  String get walletTypeConsultationRefund;

  /// No description provided for @walletTypeConsultationRelease.
  ///
  /// In vi, this message translates to:
  /// **'Thu nhập phiên tư vấn'**
  String get walletTypeConsultationRelease;

  /// No description provided for @walletTypePlatformFee.
  ///
  /// In vi, this message translates to:
  /// **'Phí nền tảng'**
  String get walletTypePlatformFee;

  /// No description provided for @walletTypeEarningSettle.
  ///
  /// In vi, this message translates to:
  /// **'Thu nhập được đối soát'**
  String get walletTypeEarningSettle;

  /// No description provided for @walletTypeWithdrawalHold.
  ///
  /// In vi, this message translates to:
  /// **'Yêu cầu rút tiền'**
  String get walletTypeWithdrawalHold;

  /// No description provided for @walletTypeWithdrawalRefund.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn tiền yêu cầu rút'**
  String get walletTypeWithdrawalRefund;

  /// No description provided for @walletTypeWithdrawalPayout.
  ///
  /// In vi, this message translates to:
  /// **'Đã chuyển khoản rút tiền'**
  String get walletTypeWithdrawalPayout;

  /// No description provided for @walletTypeAccountDeletionRefund.
  ///
  /// In vi, this message translates to:
  /// **'Hoàn số dư khi xoá tài khoản'**
  String get walletTypeAccountDeletionRefund;

  /// No description provided for @walletTypeAdjustment.
  ///
  /// In vi, this message translates to:
  /// **'Điều chỉnh bởi quản trị viên'**
  String get walletTypeAdjustment;

  /// No description provided for @walletTypeOther.
  ///
  /// In vi, this message translates to:
  /// **'Giao dịch khác'**
  String get walletTypeOther;

  /// No description provided for @walletTopupCta.
  ///
  /// In vi, this message translates to:
  /// **'Nạp tiền'**
  String get walletTopupCta;

  /// No description provided for @walletWithdrawCta.
  ///
  /// In vi, this message translates to:
  /// **'Rút tiền'**
  String get walletWithdrawCta;

  /// No description provided for @topupHeading.
  ///
  /// In vi, this message translates to:
  /// **'Nạp tiền vào ví'**
  String get topupHeading;

  /// No description provided for @topupSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Chọn cách thanh toán và số tiền; tiền vào ví ngay khi thanh toán thành công.'**
  String get topupSubtitle;

  /// No description provided for @topupMethodLabel.
  ///
  /// In vi, this message translates to:
  /// **'Phương thức'**
  String get topupMethodLabel;

  /// No description provided for @topupProviderPayos.
  ///
  /// In vi, this message translates to:
  /// **'Chuyển khoản ngân hàng (PayOS)'**
  String get topupProviderPayos;

  /// No description provided for @topupProviderMomo.
  ///
  /// In vi, this message translates to:
  /// **'MoMo'**
  String get topupProviderMomo;

  /// No description provided for @topupPayosHint.
  ///
  /// In vi, this message translates to:
  /// **'Quét mã VietQR bằng ứng dụng ngân hàng bất kỳ.'**
  String get topupPayosHint;

  /// No description provided for @topupMomoHint.
  ///
  /// In vi, this message translates to:
  /// **'Ví MoMo, thẻ ATM nội địa hoặc Visa/Master.'**
  String get topupMomoHint;

  /// No description provided for @topupProviderOff.
  ///
  /// In vi, this message translates to:
  /// **'Chưa được cấu hình trên hệ thống.'**
  String get topupProviderOff;

  /// No description provided for @topupSandboxBadge.
  ///
  /// In vi, this message translates to:
  /// **'Thử nghiệm'**
  String get topupSandboxBadge;

  /// No description provided for @topupSandboxHint.
  ///
  /// In vi, this message translates to:
  /// **'Môi trường thử nghiệm của MoMo, không trừ tiền thật. Chọn “Thanh toán bằng thẻ ATM” và dùng thẻ test: số thẻ 9704 0000 0000 0018, tên NGUYEN VAN A, ngày phát hành 03/07 (gõ liền 0307), mã OTP: OTP.'**
  String get topupSandboxHint;

  /// No description provided for @topupAmountLabel.
  ///
  /// In vi, this message translates to:
  /// **'Số tiền'**
  String get topupAmountLabel;

  /// No description provided for @topupAmountRange.
  ///
  /// In vi, this message translates to:
  /// **'Từ {min} đến {max}.'**
  String topupAmountRange(String min, String max);

  /// No description provided for @topupSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Tiếp tục thanh toán'**
  String get topupSubmit;

  /// No description provided for @topupCreateError.
  ///
  /// In vi, this message translates to:
  /// **'Không tạo được giao dịch, vui lòng thử lại.'**
  String get topupCreateError;

  /// No description provided for @topupLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được thông tin nạp tiền.'**
  String get topupLoadError;

  /// No description provided for @topupRecentTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lệnh nạp gần đây'**
  String get topupRecentTitle;

  /// No description provided for @topupStatusPending.
  ///
  /// In vi, this message translates to:
  /// **'Đang chờ thanh toán'**
  String get topupStatusPending;

  /// No description provided for @topupStatusPaid.
  ///
  /// In vi, this message translates to:
  /// **'Thành công'**
  String get topupStatusPaid;

  /// No description provided for @topupStatusCancelled.
  ///
  /// In vi, this message translates to:
  /// **'Đã huỷ'**
  String get topupStatusCancelled;

  /// No description provided for @topupStatusExpired.
  ///
  /// In vi, this message translates to:
  /// **'Hết hạn'**
  String get topupStatusExpired;

  /// No description provided for @topupStatusFailed.
  ///
  /// In vi, this message translates to:
  /// **'Không thành công'**
  String get topupStatusFailed;

  /// No description provided for @topupPaidTitle.
  ///
  /// In vi, this message translates to:
  /// **'Nạp tiền thành công'**
  String get topupPaidTitle;

  /// No description provided for @topupPaidHint.
  ///
  /// In vi, this message translates to:
  /// **'Số tiền đã được cộng vào số dư khả dụng của bạn.'**
  String get topupPaidHint;

  /// No description provided for @topupPendingTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đang xác nhận thanh toán'**
  String get topupPendingTitle;

  /// No description provided for @topupPendingHint.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng chờ trong giây lát.'**
  String get topupPendingHint;

  /// No description provided for @topupPendingSlowHint.
  ///
  /// In vi, this message translates to:
  /// **'Chưa nhận được xác nhận. Nếu bạn đã thanh toán, ví sẽ tự được cộng khi cổng thanh toán xác nhận.'**
  String get topupPendingSlowHint;

  /// No description provided for @topupReopenCheckout.
  ///
  /// In vi, this message translates to:
  /// **'Mở lại trang thanh toán'**
  String get topupReopenCheckout;

  /// No description provided for @topupCancelOrder.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lệnh nạp'**
  String get topupCancelOrder;

  /// No description provided for @topupKeepOrder.
  ///
  /// In vi, this message translates to:
  /// **'Không huỷ'**
  String get topupKeepOrder;

  /// No description provided for @topupCancelDialogTitle.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lệnh nạp tiền này?'**
  String get topupCancelDialogTitle;

  /// No description provided for @topupCancelDialogDesc.
  ///
  /// In vi, this message translates to:
  /// **'Lệnh sẽ được đánh dấu đã huỷ. Nếu bạn đã thanh toán xong trên trang của cổng thanh toán, tiền vẫn được cộng vào ví.'**
  String get topupCancelDialogDesc;

  /// No description provided for @topupCancelError.
  ///
  /// In vi, this message translates to:
  /// **'Không huỷ được lệnh nạp, vui lòng thử lại.'**
  String get topupCancelError;

  /// No description provided for @topupPendingBanner.
  ///
  /// In vi, this message translates to:
  /// **'Bạn có một lệnh nạp {amount} qua {provider} chưa thanh toán xong.'**
  String topupPendingBanner(String amount, String provider);

  /// No description provided for @topupAttemptFailedTitle.
  ///
  /// In vi, this message translates to:
  /// **'Thanh toán chưa thành công'**
  String get topupAttemptFailedTitle;

  /// No description provided for @topupAttemptFailedHint.
  ///
  /// In vi, this message translates to:
  /// **'Cổng thanh toán đã từ chối lần thanh toán này nên ví chưa bị thay đổi. Bạn có thể thử lại với thẻ hoặc tài khoản khác trên cùng trang thanh toán.'**
  String get topupAttemptFailedHint;

  /// No description provided for @topupRefresh.
  ///
  /// In vi, this message translates to:
  /// **'Kiểm tra lại'**
  String get topupRefresh;

  /// No description provided for @topupCancelledTitle.
  ///
  /// In vi, this message translates to:
  /// **'Giao dịch đã bị huỷ'**
  String get topupCancelledTitle;

  /// No description provided for @topupExpiredTitle.
  ///
  /// In vi, this message translates to:
  /// **'Giao dịch đã hết hạn'**
  String get topupExpiredTitle;

  /// No description provided for @topupFailedTitle.
  ///
  /// In vi, this message translates to:
  /// **'Thanh toán không thành công'**
  String get topupFailedTitle;

  /// No description provided for @topupNotChargedHint.
  ///
  /// In vi, this message translates to:
  /// **'Ví của bạn không thay đổi. Nếu tài khoản đã bị trừ tiền, hãy liên hệ hỗ trợ kèm mã lệnh bên dưới.'**
  String get topupNotChargedHint;

  /// No description provided for @topupTryAgain.
  ///
  /// In vi, this message translates to:
  /// **'Nạp lại'**
  String get topupTryAgain;

  /// No description provided for @topupOrderCode.
  ///
  /// In vi, this message translates to:
  /// **'Mã lệnh'**
  String get topupOrderCode;

  /// No description provided for @topupCreatedAt.
  ///
  /// In vi, this message translates to:
  /// **'Thời gian tạo'**
  String get topupCreatedAt;

  /// No description provided for @topupLawyerOnly.
  ///
  /// In vi, this message translates to:
  /// **'Ví luật sư nhận tiền từ thu nhập phiên tư vấn, không nạp tiền.'**
  String get topupLawyerOnly;

  /// No description provided for @withdrawSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Tiền được chuyển về tài khoản ngân hàng của bạn sau khi quản trị viên duyệt.'**
  String get withdrawSubtitle;

  /// No description provided for @withdrawAvailable.
  ///
  /// In vi, this message translates to:
  /// **'Có thể rút'**
  String get withdrawAvailable;

  /// No description provided for @withdrawRemainingToday.
  ///
  /// In vi, this message translates to:
  /// **'Còn lại hôm nay'**
  String get withdrawRemainingToday;

  /// No description provided for @withdrawAmountLabel.
  ///
  /// In vi, this message translates to:
  /// **'Số tiền rút'**
  String get withdrawAmountLabel;

  /// No description provided for @withdrawLimitsHint.
  ///
  /// In vi, this message translates to:
  /// **'Tối thiểu {min} mỗi lệnh, tối đa {daily} mỗi ngày. Không mất phí.'**
  String withdrawLimitsHint(String min, String daily);

  /// No description provided for @withdrawAmountMin.
  ///
  /// In vi, this message translates to:
  /// **'Số tiền tối thiểu là {min}.'**
  String withdrawAmountMin(String min);

  /// No description provided for @withdrawAmountMax.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chỉ có thể rút tối đa {max} lúc này.'**
  String withdrawAmountMax(String max);

  /// No description provided for @withdrawSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Gửi yêu cầu rút tiền'**
  String get withdrawSubmit;

  /// No description provided for @withdrawCreated.
  ///
  /// In vi, this message translates to:
  /// **'Đã gửi yêu cầu rút {amount}. Tiền được giữ lại cho tới khi quản trị viên xử lý.'**
  String withdrawCreated(String amount);

  /// No description provided for @withdrawHistoryTitle.
  ///
  /// In vi, this message translates to:
  /// **'Lệnh rút tiền của tôi'**
  String get withdrawHistoryTitle;

  /// No description provided for @withdrawEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Bạn chưa có lệnh rút tiền nào.'**
  String get withdrawEmpty;

  /// No description provided for @withdrawCancelButton.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lệnh'**
  String get withdrawCancelButton;

  /// No description provided for @withdrawCancelTitle.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ lệnh rút tiền này?'**
  String get withdrawCancelTitle;

  /// No description provided for @withdrawCancelDesc.
  ///
  /// In vi, this message translates to:
  /// **'Số tiền được hoàn lại vào số dư khả dụng ngay.'**
  String get withdrawCancelDesc;

  /// No description provided for @withdrawKeep.
  ///
  /// In vi, this message translates to:
  /// **'Không huỷ'**
  String get withdrawKeep;

  /// No description provided for @withdrawStatusPending.
  ///
  /// In vi, this message translates to:
  /// **'Chờ duyệt'**
  String get withdrawStatusPending;

  /// No description provided for @withdrawStatusProcessing.
  ///
  /// In vi, this message translates to:
  /// **'Đang chi'**
  String get withdrawStatusProcessing;

  /// No description provided for @withdrawStatusPaid.
  ///
  /// In vi, this message translates to:
  /// **'Đã chuyển'**
  String get withdrawStatusPaid;

  /// No description provided for @withdrawStatusRejected.
  ///
  /// In vi, this message translates to:
  /// **'Bị từ chối'**
  String get withdrawStatusRejected;

  /// No description provided for @withdrawStatusCancelled.
  ///
  /// In vi, this message translates to:
  /// **'Đã huỷ'**
  String get withdrawStatusCancelled;

  /// No description provided for @withdrawLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được thông tin rút tiền.'**
  String get withdrawLoadError;

  /// No description provided for @withdrawCreateError.
  ///
  /// In vi, this message translates to:
  /// **'Không gửi được yêu cầu rút tiền.'**
  String get withdrawCreateError;

  /// No description provided for @withdrawCodeTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xác nhận rút tiền'**
  String get withdrawCodeTitle;

  /// No description provided for @withdrawCodeSummary.
  ///
  /// In vi, this message translates to:
  /// **'Rút {amount} về {account}.'**
  String withdrawCodeSummary(String amount, String account);

  /// No description provided for @withdrawCodeSentTo.
  ///
  /// In vi, this message translates to:
  /// **'Mã xác nhận 6 chữ số đã được gửi tới {email}, có hiệu lực tới {time}.'**
  String withdrawCodeSentTo(String email, String time);

  /// No description provided for @withdrawCodeLabel.
  ///
  /// In vi, this message translates to:
  /// **'Mã xác nhận'**
  String get withdrawCodeLabel;

  /// No description provided for @withdrawCodeConfirm.
  ///
  /// In vi, this message translates to:
  /// **'Xác nhận rút tiền'**
  String get withdrawCodeConfirm;

  /// No description provided for @withdrawCodeResend.
  ///
  /// In vi, this message translates to:
  /// **'Gửi lại mã'**
  String get withdrawCodeResend;

  /// No description provided for @withdrawCodeResendIn.
  ///
  /// In vi, this message translates to:
  /// **'Gửi lại mã sau {seconds} giây'**
  String withdrawCodeResendIn(int seconds);

  /// No description provided for @withdrawCodeSendError.
  ///
  /// In vi, this message translates to:
  /// **'Không gửi được mã xác nhận.'**
  String get withdrawCodeSendError;

  /// No description provided for @withdrawCancelError.
  ///
  /// In vi, this message translates to:
  /// **'Không huỷ được lệnh rút tiền.'**
  String get withdrawCancelError;

  /// No description provided for @withdrawToAccount.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản nhận tiền'**
  String get withdrawToAccount;

  /// No description provided for @withdrawChooseAccount.
  ///
  /// In vi, this message translates to:
  /// **'Chọn tài khoản nhận tiền'**
  String get withdrawChooseAccount;

  /// No description provided for @withdrawChangeAccount.
  ///
  /// In vi, this message translates to:
  /// **'Đổi'**
  String get withdrawChangeAccount;

  /// No description provided for @withdrawManageAccounts.
  ///
  /// In vi, this message translates to:
  /// **'Quản lý tài khoản ngân hàng'**
  String get withdrawManageAccounts;

  /// No description provided for @withdrawBankAdd.
  ///
  /// In vi, this message translates to:
  /// **'Thêm tài khoản'**
  String get withdrawBankAdd;

  /// No description provided for @withdrawBankAddTitle.
  ///
  /// In vi, this message translates to:
  /// **'Thêm tài khoản ngân hàng'**
  String get withdrawBankAddTitle;

  /// No description provided for @withdrawBankEditTitle.
  ///
  /// In vi, this message translates to:
  /// **'Sửa tài khoản ngân hàng'**
  String get withdrawBankEditTitle;

  /// No description provided for @withdrawBankNameHint.
  ///
  /// In vi, this message translates to:
  /// **'Tên chủ tài khoản phải trùng với tên ngân hàng đang lưu, nếu không giao dịch sẽ bị trả lại.'**
  String get withdrawBankNameHint;

  /// No description provided for @withdrawBankLabel.
  ///
  /// In vi, this message translates to:
  /// **'Ngân hàng'**
  String get withdrawBankLabel;

  /// No description provided for @withdrawBankPlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Chọn ngân hàng'**
  String get withdrawBankPlaceholder;

  /// No description provided for @withdrawBankNumberLabel.
  ///
  /// In vi, this message translates to:
  /// **'Số tài khoản'**
  String get withdrawBankNumberLabel;

  /// No description provided for @withdrawBankHolderLabel.
  ///
  /// In vi, this message translates to:
  /// **'Tên chủ tài khoản'**
  String get withdrawBankHolderLabel;

  /// No description provided for @withdrawBankSave.
  ///
  /// In vi, this message translates to:
  /// **'Lưu tài khoản'**
  String get withdrawBankSave;

  /// No description provided for @withdrawBankSaved.
  ///
  /// In vi, this message translates to:
  /// **'Đã lưu tài khoản ngân hàng.'**
  String get withdrawBankSaved;

  /// No description provided for @withdrawBankDefault.
  ///
  /// In vi, this message translates to:
  /// **'Mặc định'**
  String get withdrawBankDefault;

  /// No description provided for @withdrawBankMakeDefault.
  ///
  /// In vi, this message translates to:
  /// **'Đặt làm mặc định'**
  String get withdrawBankMakeDefault;

  /// No description provided for @withdrawBankEdit.
  ///
  /// In vi, this message translates to:
  /// **'Sửa'**
  String get withdrawBankEdit;

  /// No description provided for @withdrawBankRemove.
  ///
  /// In vi, this message translates to:
  /// **'Xoá tài khoản'**
  String get withdrawBankRemove;

  /// No description provided for @withdrawBankRemoveTitle.
  ///
  /// In vi, this message translates to:
  /// **'Xoá tài khoản này?'**
  String get withdrawBankRemoveTitle;

  /// No description provided for @withdrawBankRemoveDesc.
  ///
  /// In vi, this message translates to:
  /// **'Các lệnh rút đã gửi vẫn giữ thông tin cũ.'**
  String get withdrawBankRemoveDesc;

  /// No description provided for @withdrawBankEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có tài khoản ngân hàng nào. Thêm một tài khoản để rút tiền.'**
  String get withdrawBankEmpty;

  /// No description provided for @withdrawBankSaveError.
  ///
  /// In vi, this message translates to:
  /// **'Không lưu được tài khoản ngân hàng.'**
  String get withdrawBankSaveError;

  /// No description provided for @withdrawBankRemoveError.
  ///
  /// In vi, this message translates to:
  /// **'Không xoá được tài khoản ngân hàng.'**
  String get withdrawBankRemoveError;

  /// No description provided for @withdrawBankRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng chọn ngân hàng.'**
  String get withdrawBankRequired;

  /// No description provided for @withdrawBankNumberInvalid.
  ///
  /// In vi, this message translates to:
  /// **'Số tài khoản gồm 6 đến 32 chữ số.'**
  String get withdrawBankNumberInvalid;

  /// No description provided for @withdrawBankHolderRequired.
  ///
  /// In vi, this message translates to:
  /// **'Vui lòng nhập tên chủ tài khoản.'**
  String get withdrawBankHolderRequired;

  /// No description provided for @chatSearchPeople.
  ///
  /// In vi, this message translates to:
  /// **'Tìm người nhắn...'**
  String get chatSearchPeople;

  /// No description provided for @chatInboxEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có cuộc trò chuyện nào. Tin nhắn mở khi bạn có phiên tư vấn.'**
  String get chatInboxEmpty;

  /// No description provided for @chatNoSearchResults.
  ///
  /// In vi, this message translates to:
  /// **'Không tìm thấy cuộc trò chuyện nào.'**
  String get chatNoSearchResults;

  /// No description provided for @chatLoadError.
  ///
  /// In vi, this message translates to:
  /// **'Không tải được cuộc trò chuyện.'**
  String get chatLoadError;

  /// No description provided for @chatNoMessagesYet.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có tin nhắn'**
  String get chatNoMessagesYet;

  /// No description provided for @chatYouSaid.
  ///
  /// In vi, this message translates to:
  /// **'Bạn: {text}'**
  String chatYouSaid(String text);

  /// No description provided for @chatJustNow.
  ///
  /// In vi, this message translates to:
  /// **'vừa xong'**
  String get chatJustNow;

  /// No description provided for @chatMinutesAgo.
  ///
  /// In vi, this message translates to:
  /// **'{count} phút'**
  String chatMinutesAgo(int count);

  /// No description provided for @chatHoursAgo.
  ///
  /// In vi, this message translates to:
  /// **'{count} giờ'**
  String chatHoursAgo(int count);

  /// No description provided for @chatDaysAgo.
  ///
  /// In vi, this message translates to:
  /// **'{count} ngày'**
  String chatDaysAgo(int count);

  /// No description provided for @chatDeletedAccount.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản đã xoá'**
  String get chatDeletedAccount;

  /// No description provided for @chatEmpty.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có tin nhắn nào. Hãy mở lời nhé.'**
  String get chatEmpty;

  /// No description provided for @chatPlaceholder.
  ///
  /// In vi, this message translates to:
  /// **'Nhập tin nhắn…'**
  String get chatPlaceholder;

  /// No description provided for @chatSendError.
  ///
  /// In vi, this message translates to:
  /// **'Không gửi được tin nhắn. Vui lòng thử lại.'**
  String get chatSendError;

  /// No description provided for @chatNoActiveConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Không có phiên nào đang diễn ra'**
  String get chatNoActiveConsultation;

  /// No description provided for @chatNotStartedYet.
  ///
  /// In vi, this message translates to:
  /// **'{service} · chưa tới giờ, bạn gửi trước được'**
  String chatNotStartedYet(String service);

  /// No description provided for @chatBlockedNoConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ nhắn tin được khi buổi tư vấn đang diễn ra. Phòng mở trước giờ hẹn {minutes} phút.'**
  String chatBlockedNoConsultation(int minutes);

  /// No description provided for @chatBlockedConsultationEnded.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn đã kết thúc, phòng tư vấn đã đóng. Luật sư sẽ gửi kết quả tư vấn cho bạn.'**
  String get chatBlockedConsultationEnded;

  /// No description provided for @chatBlockedConsultationEndedLawyer.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn đã kết thúc, phòng tư vấn đã đóng. Hãy gửi kết quả tư vấn để hoàn thành phiên.'**
  String get chatBlockedConsultationEndedLawyer;

  /// No description provided for @chatSendOutcome.
  ///
  /// In vi, this message translates to:
  /// **'Gửi kết quả tư vấn'**
  String get chatSendOutcome;

  /// No description provided for @chatRoomClosingIn.
  ///
  /// In vi, this message translates to:
  /// **'Đã hết giờ tư vấn. Phòng sẽ đóng sau {time}, sau đó không nhắn tin hay gọi được nữa.'**
  String chatRoomClosingIn(String time);

  /// No description provided for @chatBlockedDeleted.
  ///
  /// In vi, this message translates to:
  /// **'Bạn không thể nhắn cho tài khoản này nữa.'**
  String get chatBlockedDeleted;

  /// No description provided for @chatBlockedInactive.
  ///
  /// In vi, this message translates to:
  /// **'Tài khoản tạm thời không hoạt động.'**
  String get chatBlockedInactive;

  /// No description provided for @chatFileTooLarge.
  ///
  /// In vi, this message translates to:
  /// **'Mỗi tệp tối đa 10 MB.'**
  String get chatFileTooLarge;

  /// No description provided for @chatTooManyFiles.
  ///
  /// In vi, this message translates to:
  /// **'Mỗi tin nhắn chỉ gửi tối đa {max} tệp.'**
  String chatTooManyFiles(int max);

  /// No description provided for @chatFileUnsupported.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ gửi được PDF và ảnh JPG, PNG, WEBP.'**
  String get chatFileUnsupported;

  /// No description provided for @chatAttachDocumentHint.
  ///
  /// In vi, this message translates to:
  /// **'PDF, tối đa 10 MB'**
  String get chatAttachDocumentHint;

  /// No description provided for @chatFileOpenError.
  ///
  /// In vi, this message translates to:
  /// **'Không mở được tệp này.'**
  String get chatFileOpenError;

  /// No description provided for @chatDetails.
  ///
  /// In vi, this message translates to:
  /// **'Thông tin cuộc trò chuyện'**
  String get chatDetails;

  /// No description provided for @chatDetailsConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Phiên tư vấn'**
  String get chatDetailsConsultation;

  /// No description provided for @chatDetailsFiles.
  ///
  /// In vi, this message translates to:
  /// **'File đã gửi ({count})'**
  String chatDetailsFiles(int count);

  /// No description provided for @chatDetailsNoFiles.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có file nào trong đoạn chat này.'**
  String get chatDetailsNoFiles;

  /// No description provided for @chatDetailsLinks.
  ///
  /// In vi, this message translates to:
  /// **'Liên kết ({count})'**
  String chatDetailsLinks(int count);

  /// No description provided for @chatDetailsNoLinks.
  ///
  /// In vi, this message translates to:
  /// **'Chưa có liên kết nào được gửi.'**
  String get chatDetailsNoLinks;

  /// No description provided for @chatDetailsNoConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Hiện không có phiên tư vấn nào đang diễn ra giữa hai bên.'**
  String get chatDetailsNoConsultation;

  /// No description provided for @chatOpenConsultation.
  ///
  /// In vi, this message translates to:
  /// **'Mở phiên tư vấn'**
  String get chatOpenConsultation;

  /// No description provided for @callStart.
  ///
  /// In vi, this message translates to:
  /// **'Gọi thoại'**
  String get callStart;

  /// No description provided for @callStartVideo.
  ///
  /// In vi, this message translates to:
  /// **'Gọi video'**
  String get callStartVideo;

  /// No description provided for @callCalling.
  ///
  /// In vi, this message translates to:
  /// **'Đang gọi…'**
  String get callCalling;

  /// No description provided for @callIncoming.
  ///
  /// In vi, this message translates to:
  /// **'{name} đang gọi cho bạn'**
  String callIncoming(String name);

  /// No description provided for @callAnswer.
  ///
  /// In vi, this message translates to:
  /// **'Trả lời'**
  String get callAnswer;

  /// No description provided for @callDecline.
  ///
  /// In vi, this message translates to:
  /// **'Từ chối'**
  String get callDecline;

  /// No description provided for @callHangUp.
  ///
  /// In vi, this message translates to:
  /// **'Kết thúc'**
  String get callHangUp;

  /// No description provided for @callInCall.
  ///
  /// In vi, this message translates to:
  /// **'Đang trong cuộc gọi'**
  String get callInCall;

  /// No description provided for @callConnecting.
  ///
  /// In vi, this message translates to:
  /// **'Đang kết nối…'**
  String get callConnecting;

  /// No description provided for @callMute.
  ///
  /// In vi, this message translates to:
  /// **'Tắt micro'**
  String get callMute;

  /// No description provided for @callUnmute.
  ///
  /// In vi, this message translates to:
  /// **'Mở micro'**
  String get callUnmute;

  /// No description provided for @callCameraOn.
  ///
  /// In vi, this message translates to:
  /// **'Bật camera'**
  String get callCameraOn;

  /// No description provided for @callCameraOff.
  ///
  /// In vi, this message translates to:
  /// **'Tắt camera'**
  String get callCameraOff;

  /// No description provided for @callSpeakerOn.
  ///
  /// In vi, this message translates to:
  /// **'Bật loa ngoài'**
  String get callSpeakerOn;

  /// No description provided for @callSpeakerOff.
  ///
  /// In vi, this message translates to:
  /// **'Tắt loa ngoài'**
  String get callSpeakerOff;

  /// No description provided for @callSwitchCamera.
  ///
  /// In vi, this message translates to:
  /// **'Đổi camera'**
  String get callSwitchCamera;

  /// No description provided for @callCameraDenied.
  ///
  /// In vi, this message translates to:
  /// **'Không truy cập được camera. Hãy cho LegalMateVN dùng camera trong Cài đặt của máy rồi thử lại.'**
  String get callCameraDenied;

  /// No description provided for @callMicDenied.
  ///
  /// In vi, this message translates to:
  /// **'Không truy cập được micro. Hãy cho LegalMateVN dùng micro trong Cài đặt của máy rồi gọi lại.'**
  String get callMicDenied;

  /// No description provided for @callFailed.
  ///
  /// In vi, this message translates to:
  /// **'Không kết nối được cuộc gọi. Hãy thử lại.'**
  String get callFailed;

  /// No description provided for @callUnavailable.
  ///
  /// In vi, this message translates to:
  /// **'Tính năng gọi điện chưa được bật'**
  String get callUnavailable;

  /// No description provided for @callNotInProgress.
  ///
  /// In vi, this message translates to:
  /// **'Chỉ gọi được khi buổi tư vấn đang diễn ra.'**
  String get callNotInProgress;

  /// No description provided for @callEnded.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc gọi đã kết thúc.'**
  String get callEnded;

  /// No description provided for @callEndedRoomClosed.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn đã kết thúc nên cuộc gọi đã dừng.'**
  String get callEndedRoomClosed;

  /// No description provided for @callBack.
  ///
  /// In vi, this message translates to:
  /// **'Quay lại'**
  String get callBack;

  /// No description provided for @callJoin.
  ///
  /// In vi, this message translates to:
  /// **'Vào cuộc gọi'**
  String get callJoin;

  /// No description provided for @callLater.
  ///
  /// In vi, this message translates to:
  /// **'Để sau'**
  String get callLater;

  /// No description provided for @callRetry.
  ///
  /// In vi, this message translates to:
  /// **'Thử lại'**
  String get callRetry;

  /// No description provided for @callChat.
  ///
  /// In vi, this message translates to:
  /// **'Tin nhắn'**
  String get callChat;

  /// No description provided for @callOutputEarpiece.
  ///
  /// In vi, this message translates to:
  /// **'Loa trong'**
  String get callOutputEarpiece;

  /// No description provided for @callOutputSpeaker.
  ///
  /// In vi, this message translates to:
  /// **'Loa ngoài'**
  String get callOutputSpeaker;

  /// No description provided for @callOutputHeadset.
  ///
  /// In vi, this message translates to:
  /// **'Tai nghe'**
  String get callOutputHeadset;

  /// No description provided for @callOutputBluetooth.
  ///
  /// In vi, this message translates to:
  /// **'Bluetooth'**
  String get callOutputBluetooth;

  /// No description provided for @callNoOtherOutput.
  ///
  /// In vi, this message translates to:
  /// **'Chưa kết nối tai nghe hay loa Bluetooth nào. Gọi video luôn phát ra loa ngoài.'**
  String get callNoOtherOutput;

  /// No description provided for @callPartyJoined.
  ///
  /// In vi, this message translates to:
  /// **'{name} đã vào cuộc gọi'**
  String callPartyJoined(String name);

  /// No description provided for @callPartyLeft.
  ///
  /// In vi, this message translates to:
  /// **'{name} đã rời cuộc gọi'**
  String callPartyLeft(String name);

  /// No description provided for @callPartyMuted.
  ///
  /// In vi, this message translates to:
  /// **'{name} đã tắt micro'**
  String callPartyMuted(String name);

  /// No description provided for @callLinkWeak.
  ///
  /// In vi, this message translates to:
  /// **'Kết nối yếu'**
  String get callLinkWeak;

  /// No description provided for @callLinkReconnecting.
  ///
  /// In vi, this message translates to:
  /// **'Đang kết nối lại…'**
  String get callLinkReconnecting;

  /// No description provided for @callTimeLeft.
  ///
  /// In vi, this message translates to:
  /// **'Buổi tư vấn còn {time}'**
  String callTimeLeft(String time);

  /// No description provided for @callRoomClosingIn.
  ///
  /// In vi, this message translates to:
  /// **'Hết giờ · cuộc gọi kết thúc sau {time}'**
  String callRoomClosingIn(String time);

  /// No description provided for @callOpenSettings.
  ///
  /// In vi, this message translates to:
  /// **'Mở Cài đặt'**
  String get callOpenSettings;

  /// No description provided for @callYou.
  ///
  /// In vi, this message translates to:
  /// **'Bạn'**
  String get callYou;

  /// No description provided for @callMinimize.
  ///
  /// In vi, this message translates to:
  /// **'Thu nhỏ'**
  String get callMinimize;

  /// No description provided for @chatCallOutgoing.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc gọi đi'**
  String get chatCallOutgoing;

  /// No description provided for @chatCallIncoming.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc gọi đến'**
  String get chatCallIncoming;

  /// No description provided for @chatCallMissed.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc gọi nhỡ'**
  String get chatCallMissed;

  /// No description provided for @chatCallNoAnswer.
  ///
  /// In vi, this message translates to:
  /// **'Không có người trả lời'**
  String get chatCallNoAnswer;

  /// No description provided for @chatCallDeclined.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc gọi bị từ chối'**
  String get chatCallDeclined;

  /// No description provided for @chatCallDeclinedByYou.
  ///
  /// In vi, this message translates to:
  /// **'Bạn đã từ chối cuộc gọi'**
  String get chatCallDeclinedByYou;

  /// No description provided for @callDurationMinutesSeconds.
  ///
  /// In vi, this message translates to:
  /// **'{minutes} phút {seconds} giây'**
  String callDurationMinutesSeconds(int minutes, int seconds);

  /// No description provided for @callDurationMinutes.
  ///
  /// In vi, this message translates to:
  /// **'{minutes} phút'**
  String callDurationMinutes(int minutes);

  /// No description provided for @callDurationSeconds.
  ///
  /// In vi, this message translates to:
  /// **'{seconds} giây'**
  String callDurationSeconds(int seconds);

  /// No description provided for @pushChannelGeneral.
  ///
  /// In vi, this message translates to:
  /// **'Thông báo chung'**
  String get pushChannelGeneral;

  /// No description provided for @pushChannelMessages.
  ///
  /// In vi, this message translates to:
  /// **'Tin nhắn'**
  String get pushChannelMessages;

  /// No description provided for @pushChannelUrgent.
  ///
  /// In vi, this message translates to:
  /// **'Yêu cầu tư vấn ngay'**
  String get pushChannelUrgent;

  /// No description provided for @pushChannelCalls.
  ///
  /// In vi, this message translates to:
  /// **'Cuộc gọi đến'**
  String get pushChannelCalls;

  /// No description provided for @resetPasswordTitle.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lại mật khẩu'**
  String get resetPasswordTitle;

  /// No description provided for @resetPasswordHeading.
  ///
  /// In vi, this message translates to:
  /// **'Tạo mật khẩu mới'**
  String get resetPasswordHeading;

  /// No description provided for @resetPasswordSubtitle.
  ///
  /// In vi, this message translates to:
  /// **'Nhập mật khẩu mới cho tài khoản của bạn.'**
  String get resetPasswordSubtitle;

  /// No description provided for @resetPasswordSubmit.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lại mật khẩu'**
  String get resetPasswordSubmit;

  /// No description provided for @resetPasswordInvalidLink.
  ///
  /// In vi, this message translates to:
  /// **'Liên kết đặt lại mật khẩu không hợp lệ. Vui lòng yêu cầu lại từ trang quên mật khẩu.'**
  String get resetPasswordInvalidLink;

  /// No description provided for @resetPasswordFailed.
  ///
  /// In vi, this message translates to:
  /// **'Không thể đặt lại mật khẩu. Vui lòng thử lại sau.'**
  String get resetPasswordFailed;

  /// No description provided for @resetPasswordDone.
  ///
  /// In vi, this message translates to:
  /// **'Đặt lại mật khẩu thành công. Đang chuyển đến trang đăng nhập...'**
  String get resetPasswordDone;

  /// No description provided for @emailConfirmedNotice.
  ///
  /// In vi, this message translates to:
  /// **'Email đã được xác nhận. Mời bạn đăng nhập.'**
  String get emailConfirmedNotice;

  /// No description provided for @callBlockedNotACallService.
  ///
  /// In vi, this message translates to:
  /// **'Gói tư vấn này chỉ có nhắn tin, không bao gồm gọi điện.'**
  String get callBlockedNotACallService;

  /// No description provided for @chatReply.
  ///
  /// In vi, this message translates to:
  /// **'Trả lời'**
  String get chatReply;

  /// No description provided for @chatReplyingTo.
  ///
  /// In vi, this message translates to:
  /// **'Đang trả lời {name}'**
  String chatReplyingTo(String name);

  /// No description provided for @chatReplyingToSelf.
  ///
  /// In vi, this message translates to:
  /// **'Đang trả lời chính bạn'**
  String get chatReplyingToSelf;

  /// No description provided for @chatCancelReply.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ trả lời'**
  String get chatCancelReply;

  /// No description provided for @chatQuoteYou.
  ///
  /// In vi, this message translates to:
  /// **'Bạn'**
  String get chatQuoteYou;

  /// No description provided for @chatQuoteAttachment.
  ///
  /// In vi, this message translates to:
  /// **'Tệp đính kèm'**
  String get chatQuoteAttachment;

  /// No description provided for @chatQuoteVoice.
  ///
  /// In vi, this message translates to:
  /// **'Tin nhắn thoại'**
  String get chatQuoteVoice;

  /// No description provided for @chatCopy.
  ///
  /// In vi, this message translates to:
  /// **'Sao chép'**
  String get chatCopy;

  /// No description provided for @chatCopied.
  ///
  /// In vi, this message translates to:
  /// **'Đã sao chép'**
  String get chatCopied;

  /// No description provided for @chatRecall.
  ///
  /// In vi, this message translates to:
  /// **'Thu hồi'**
  String get chatRecall;

  /// No description provided for @chatRecallConfirm.
  ///
  /// In vi, this message translates to:
  /// **'Thu hồi tin nhắn này? Cả hai bên sẽ chỉ còn thấy \"Tin nhắn đã được thu hồi\".'**
  String get chatRecallConfirm;

  /// No description provided for @chatRecalled.
  ///
  /// In vi, this message translates to:
  /// **'Tin nhắn đã được thu hồi'**
  String get chatRecalled;

  /// No description provided for @chatActionFailed.
  ///
  /// In vi, this message translates to:
  /// **'Không thực hiện được. Vui lòng thử lại.'**
  String get chatActionFailed;

  /// No description provided for @chatSeen.
  ///
  /// In vi, this message translates to:
  /// **'Đã xem'**
  String get chatSeen;

  /// No description provided for @chatSent.
  ///
  /// In vi, this message translates to:
  /// **'Đã gửi'**
  String get chatSent;

  /// No description provided for @chatToday.
  ///
  /// In vi, this message translates to:
  /// **'Hôm nay'**
  String get chatToday;

  /// No description provided for @chatYesterday.
  ///
  /// In vi, this message translates to:
  /// **'Hôm qua'**
  String get chatYesterday;

  /// No description provided for @chatEmoji.
  ///
  /// In vi, this message translates to:
  /// **'Biểu tượng cảm xúc'**
  String get chatEmoji;

  /// No description provided for @chatRecordVoice.
  ///
  /// In vi, this message translates to:
  /// **'Ghi âm tin nhắn thoại'**
  String get chatRecordVoice;

  /// No description provided for @chatVoiceRecording.
  ///
  /// In vi, this message translates to:
  /// **'Đang ghi âm'**
  String get chatVoiceRecording;

  /// No description provided for @chatVoiceCancel.
  ///
  /// In vi, this message translates to:
  /// **'Huỷ ghi âm'**
  String get chatVoiceCancel;

  /// No description provided for @chatVoiceSend.
  ///
  /// In vi, this message translates to:
  /// **'Gửi tin nhắn thoại'**
  String get chatVoiceSend;

  /// No description provided for @chatVoicePlay.
  ///
  /// In vi, this message translates to:
  /// **'Phát'**
  String get chatVoicePlay;

  /// No description provided for @chatVoicePause.
  ///
  /// In vi, this message translates to:
  /// **'Tạm dừng'**
  String get chatVoicePause;

  /// No description provided for @chatVoiceDenied.
  ///
  /// In vi, this message translates to:
  /// **'Không có quyền dùng micro. Hãy cấp quyền micro cho ứng dụng rồi thử lại.'**
  String get chatVoiceDenied;

  /// No description provided for @chatVoiceFailed.
  ///
  /// In vi, this message translates to:
  /// **'Không ghi âm được. Vui lòng thử lại.'**
  String get chatVoiceFailed;

  /// No description provided for @chatVoiceOptions.
  ///
  /// In vi, this message translates to:
  /// **'Tin nhắn giọng nói'**
  String get chatVoiceOptions;

  /// No description provided for @chatVoiceModeRecording.
  ///
  /// In vi, this message translates to:
  /// **'Gửi bản ghi âm'**
  String get chatVoiceModeRecording;

  /// No description provided for @chatVoiceModeText.
  ///
  /// In vi, this message translates to:
  /// **'Gửi dạng văn bản'**
  String get chatVoiceModeText;

  /// No description provided for @chatVoiceTapToRecord.
  ///
  /// In vi, this message translates to:
  /// **'Bấm để ghi âm'**
  String get chatVoiceTapToRecord;

  /// No description provided for @chatVoiceTapToSpeak.
  ///
  /// In vi, this message translates to:
  /// **'Bấm rồi nói để chuyển thành văn bản'**
  String get chatVoiceTapToSpeak;

  /// No description provided for @chatVoiceTapToStop.
  ///
  /// In vi, this message translates to:
  /// **'Bấm để dừng'**
  String get chatVoiceTapToStop;

  /// Withdrawal history: the request's LMW code, which is also the transfer note in the owner's bank SMS (accountant-voucher.md § A4.3).
  ///
  /// In vi, this message translates to:
  /// **'Mã lệnh {code}'**
  String withdrawRequestCode(String code);

  /// Anchor, never shown. Hùng (mobile-app.md §11): add new keys right above the zzBlockHungEnd line.
  ///
  /// In vi, this message translates to:
  /// **''**
  String get zzBlockHungEnd;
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
