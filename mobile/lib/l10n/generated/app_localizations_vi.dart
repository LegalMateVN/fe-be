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
  String get loginTitle => 'Đăng nhập';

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

  @override
  String get tabAssistant => 'Trợ lý AI';

  @override
  String get loadError => 'Không tải được dữ liệu.';

  @override
  String get seeAll => 'Xem tất cả';

  @override
  String get allAreas => 'Tất cả lĩnh vực';

  @override
  String get allProvinces => 'Tất cả khu vực';

  @override
  String get homeHeroBody =>
      'Hỏi Trợ lý AI để tra cứu quy định kèm trích dẫn, hoặc chọn luật sư phù hợp để được tư vấn.';

  @override
  String get homeInstantTitle => 'Tư vấn ngay';

  @override
  String get homeInstantBody => 'Luật sư đang trực tuyến';

  @override
  String get homeBookTitle => 'Đặt lịch hẹn';

  @override
  String get homeBookBody => 'Chọn luật sư và khung giờ';

  @override
  String get homeAiTitle => 'Hỏi Trợ lý AI';

  @override
  String get homeAiBody => 'Trả lời ngay, có trích dẫn luật';

  @override
  String get homeLawyersTitle => 'Luật sư được đánh giá cao';

  @override
  String get lawyersEmptyArea => 'Chưa có luật sư nào trong lĩnh vực này.';

  @override
  String get lawyersError => 'Không tải được danh sách luật sư.';

  @override
  String get lawyersEmpty => 'Không có luật sư phù hợp với bộ lọc.';

  @override
  String get lawyerSearchTitle => 'Tìm luật sư';

  @override
  String get lawyerSearchPlaceholder => 'Tìm theo tên luật sư...';

  @override
  String lawyerResultCount(int count) {
    return '$count luật sư';
  }

  @override
  String get filters => 'Bộ lọc';

  @override
  String get filterArea => 'Lĩnh vực';

  @override
  String get filterProvince => 'Khu vực';

  @override
  String get filterPrice => 'Chi phí';

  @override
  String get filterRating => 'Đánh giá';

  @override
  String get clearFilters => 'Xoá bộ lọc';

  @override
  String get applyFilters => 'Áp dụng';

  @override
  String priceUnder(String amount) {
    return 'Dưới $amount';
  }

  @override
  String priceOver(String amount) {
    return 'Từ $amount trở lên';
  }

  @override
  String priceBetween(String min, String max) {
    return '$min – $max';
  }

  @override
  String ratingAtLeast(String n) {
    return 'Từ $n sao';
  }

  @override
  String get sortRating => 'Đánh giá cao nhất';

  @override
  String get sortReviews => 'Nhiều đánh giá nhất';

  @override
  String get sortExperience => 'Nhiều kinh nghiệm nhất';

  @override
  String get sortPriceAsc => 'Giá thấp đến cao';

  @override
  String get sortPriceDesc => 'Giá cao đến thấp';

  @override
  String get statusAvailableNow => 'Sẵn sàng tư vấn ngay';

  @override
  String get statusOnline => 'Đang trực tuyến';

  @override
  String get statusBusy => 'Đang trong phiên tư vấn';

  @override
  String get statusOffline => 'Ngoại tuyến';

  @override
  String get lawyerPrefix => 'LS.';

  @override
  String lawyerYears(int n) {
    return '$n năm kinh nghiệm';
  }

  @override
  String lawyerReviewCount(int count) {
    return '($count đánh giá)';
  }

  @override
  String get lawyerNoReviews => 'Chưa có đánh giá';

  @override
  String lawyerPriceFrom(String price) {
    return 'Từ $price';
  }

  @override
  String get lawyerNotFound =>
      'Hồ sơ này không tồn tại hoặc luật sư đang tạm ngưng hoạt động.';

  @override
  String completedSessions(int count) {
    return '$count phiên tư vấn đã hoàn thành';
  }

  @override
  String get notAccepting => 'Luật sư đang tạm ngưng nhận yêu cầu mới.';

  @override
  String get about => 'Giới thiệu';

  @override
  String get practiceInfo => 'Thông tin hành nghề';

  @override
  String get barAssociation => 'Đoàn luật sư';

  @override
  String get lawFirm => 'Tổ chức hành nghề';

  @override
  String get province => 'Khu vực';

  @override
  String get experience => 'Kinh nghiệm';

  @override
  String yearsValue(int n) {
    return '$n năm';
  }

  @override
  String get memberSince => 'Tham gia từ';

  @override
  String get verifiedNote =>
      'Chứng chỉ hành nghề và thẻ luật sư đã được LegalMateVN kiểm tra trước khi hồ sơ được hiển thị.';

  @override
  String get practiceAreas => 'Lĩnh vực chuyên môn';

  @override
  String get services => 'Dịch vụ tư vấn & chi phí';

  @override
  String get servicesEmpty => 'Luật sư chưa mở dịch vụ tư vấn nào.';

  @override
  String minutes(int n) {
    return '$n phút';
  }

  @override
  String get channelChatOnly => 'Chỉ nhắn tin';

  @override
  String get channelChatAndCall => 'Nhắn tin + gọi điện';

  @override
  String get instantBadge => 'Có tư vấn ngay';

  @override
  String get work => 'Quá trình công tác';

  @override
  String get education => 'Học vấn';

  @override
  String get present => 'nay';

  @override
  String get reviewsTitle => 'Đánh giá của khách hàng';

  @override
  String get reviewsEmpty =>
      'Chưa có đánh giá nào. Đánh giá chỉ được gửi sau khi phiên tư vấn hoàn thành.';

  @override
  String get reviewsMore => 'Xem thêm đánh giá';

  @override
  String get anonymousReviewer => 'Người dùng ẩn danh';

  @override
  String get priceFromLabel => 'Chỉ từ';

  @override
  String get bookConsultation => 'Đặt lịch tư vấn';

  @override
  String get bookingComingSoon =>
      'Đặt lịch trên app sẽ có ở bản cập nhật sau. Hiện bạn có thể đặt trên web.';

  @override
  String get assistantSignIn =>
      'Đăng nhập để hỏi Trợ lý AI và xem lại các cuộc trò chuyện.';

  @override
  String assistantGreeting(String name) {
    return 'Xin chào $name';
  }

  @override
  String get assistantWelcome =>
      'Tôi có thể giúp gì cho bạn về các vấn đề pháp lý hôm nay?';

  @override
  String get tryAsking => 'Thử hỏi';

  @override
  String suggestionQuestion(String title) {
    return 'Pháp luật quy định thế nào về $title?';
  }

  @override
  String suggestionCrimeQuestion(String title) {
    return '$title bị xử lý thế nào?';
  }

  @override
  String get assistantPlaceholder => 'Hỏi tôi bất cứ điều gì...';

  @override
  String get aiDisclaimer =>
      'AI có thể tạo ra thông tin không chính xác. Hãy xác minh các thông tin quan trọng.';

  @override
  String get send => 'Gửi';

  @override
  String get stopAnswer => 'Dừng trả lời';

  @override
  String get newChat => 'Cuộc trò chuyện mới';

  @override
  String get noChats => 'Chưa có cuộc trò chuyện nào.';

  @override
  String get pinnedChats => 'Đã ghim';

  @override
  String get recentChats => 'Gần đây';

  @override
  String get untitledChat => 'Cuộc trò chuyện mới';

  @override
  String get deleteChatHint => 'Nhấn giữ một cuộc trò chuyện để xoá.';

  @override
  String get deleteChatTitle => 'Xoá cuộc trò chuyện?';

  @override
  String deleteChatBody(String title) {
    return '\"$title\" sẽ bị xoá vĩnh viễn.';
  }

  @override
  String get delete => 'Xoá';

  @override
  String get thinking => 'Đang suy nghĩ...';

  @override
  String get answerError => 'Không nhận được câu trả lời. Vui lòng thử lại.';

  @override
  String get sources => 'Nguồn';

  @override
  String suggestAreaTitle(String area) {
    return 'Luật sư $area có thể giúp bạn';
  }

  @override
  String get suggestTopTitle => 'Luật sư được đánh giá cao có thể giúp bạn';

  @override
  String suggestSeeArea(String area) {
    return 'Xem tất cả luật sư $area';
  }

  @override
  String get suggestSeeAll => 'Tìm luật sư';

  @override
  String get draftTitle => 'Form đặt lịch đã điền sẵn';

  @override
  String get draftInstant => 'Tư vấn ngay, khi luật sư nhận';

  @override
  String get draftOpenProfile => 'Xem hồ sơ luật sư';

  @override
  String get accountSignInTitle => 'Tài khoản của bạn';

  @override
  String get assistantSignInTitle => 'Trợ lý AI pháp luật';

  @override
  String get authHello => 'Xin chào!';

  @override
  String get authGreeting => 'Chào mừng\nbạn quay lại,';

  @override
  String get createAccount => 'Tạo tài khoản mới';

  @override
  String get changePassword => 'Đổi mật khẩu';

  @override
  String get chatHistory => 'Lịch sử trò chuyện';

  @override
  String get comingSoonShort => 'Sắp có';

  @override
  String get comingSoonTitle => 'Đang được xây dựng';

  @override
  String get consultationsDone => 'Phiên đã tư vấn';

  @override
  String get draftService => 'Dịch vụ';

  @override
  String get draftDuration => 'Thời lượng';

  @override
  String get draftPrice => 'Chi phí';

  @override
  String get draftTime => 'Thời gian';

  @override
  String get editProfile => 'Chỉnh sửa thông tin';

  @override
  String get emailVerified => 'Email đã xác thực';

  @override
  String get forgotPasswordHeading => 'Lấy lại mật khẩu';

  @override
  String get homePromoTitle => 'Tư vấn pháp lý\ngọn trong 1 chạm';

  @override
  String get homeSearchHint => 'Tìm luật sư, lĩnh vực...';

  @override
  String lawyerHello(String name) {
    return 'Chào LS. $name';
  }

  @override
  String get lawyerProfileTitle => 'Hồ sơ luật sư';

  @override
  String get lawyerSchedule => 'Lịch rảnh';

  @override
  String get lawyerServices => 'Dịch vụ';

  @override
  String get lawyersEmptyHint => 'Thử bỏ bớt bộ lọc hoặc tìm theo tên khác.';

  @override
  String get notAcceptingShort => 'Tạm ngưng nhận yêu cầu';

  @override
  String get notifications => 'Thông báo';

  @override
  String get personalInfo => 'Thông tin cá nhân';

  @override
  String get profileApproved => 'Hồ sơ đã được duyệt';

  @override
  String get profileApprovedHint =>
      'Khách hàng đang thấy hồ sơ và đặt lịch với bạn.';

  @override
  String get profilePending => 'Hồ sơ đang chờ duyệt';

  @override
  String get profilePendingHint =>
      'LegalMateVN đang kiểm tra chứng chỉ và giấy tờ của bạn.';

  @override
  String get profileRejected => 'Hồ sơ bị từ chối';

  @override
  String get profileRejectedHint =>
      'Hãy cập nhật hồ sơ theo góp ý rồi gửi duyệt lại.';

  @override
  String get profileDraft => 'Hoàn thiện hồ sơ hành nghề';

  @override
  String get profileDraftHint =>
      'Điền thông tin, tải giấy tờ rồi gửi duyệt để nhận khách.';

  @override
  String get reviewsEmptyTitle => 'Chưa có đánh giá';

  @override
  String get ruleLength => 'Mật khẩu ít nhất 8 ký tự';

  @override
  String get ruleLowercase => 'Có chứa chữ thường';

  @override
  String get ruleUppercase => 'Có chứa chữ hoa';

  @override
  String get ruleDigit => 'Có chứa chữ số';

  @override
  String get ruleSpecial => 'Có chứa ký tự đặc biệt';

  @override
  String get settings => 'Cài đặt';

  @override
  String get signInPromptTitle => 'Bạn chưa đăng nhập';

  @override
  String get sortBy => 'Sắp xếp theo';

  @override
  String get tabAssistantShort => 'Trợ lý AI';

  @override
  String get tabOverview => 'Tổng quan';

  @override
  String get walletBalance => 'Số dư ví';

  @override
  String get tabConsultationsShort => 'Lịch hẹn';
}
