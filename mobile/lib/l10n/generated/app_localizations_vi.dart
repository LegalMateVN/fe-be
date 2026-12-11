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
  String get homeAllServices => 'Tất cả dịch vụ';

  @override
  String get allAreas => 'Tất cả lĩnh vực';

  @override
  String get allProvinces => 'Tất cả khu vực';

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
  String get consultationDetailTitle => 'Chi tiết lịch hẹn';

  @override
  String get lawyerServicesTitle => 'Dịch vụ tư vấn';

  @override
  String get lawyerScheduleTitle => 'Lịch rảnh';

  @override
  String get lawyerPracticeTitle => 'Hồ sơ hành nghề';

  @override
  String get lawyerPreviewTitle => 'Xem trước trang công khai';

  @override
  String get bookingModeScheduled => 'Đặt lịch hẹn';

  @override
  String get bookingModeInstant => 'Tư vấn ngay';

  @override
  String get bookingStepService => 'Chọn dịch vụ';

  @override
  String get bookingStepTime => 'Chọn ngày và giờ';

  @override
  String get bookingStepProblem => 'Mô tả vấn đề của bạn';

  @override
  String get bookingProblemLabel => 'Vấn đề cần tư vấn';

  @override
  String get bookingProblemHint =>
      'Tóm tắt sự việc, câu hỏi chính và giấy tờ bạn đang có để luật sư chuẩn bị trước.';

  @override
  String bookingNoSlots(int days) {
    return 'Luật sư chưa còn giờ trống trong $days ngày tới cho dịch vụ này.';
  }

  @override
  String get bookingAvailabilityError => 'Không tải được lịch trống.';

  @override
  String get bookingNoScheduledServices =>
      'Luật sư chưa có dịch vụ nhận đặt lịch.';

  @override
  String get bookingNoInstantServices => 'Luật sư chưa mở dịch vụ tư vấn ngay.';

  @override
  String bookingInstantReady(int minutes) {
    return 'Luật sư đang sẵn sàng và sẽ phản hồi trong vòng $minutes phút.';
  }

  @override
  String get bookingInstantUnavailable =>
      'Luật sư hiện không sẵn sàng tư vấn ngay. Bạn có thể đặt lịch hẹn.';

  @override
  String get bookingNotAccepting => 'Luật sư đang tạm ngưng nhận yêu cầu mới.';

  @override
  String get bookingPrefilledAssistant =>
      'Trợ lý AI đã điền sẵn form theo cuộc trò chuyện. Bạn kiểm tra lại rồi bấm đặt.';

  @override
  String get bookingPrefilledRebook =>
      'Đã chọn sẵn gói dịch vụ và hình thức của phiên trước. Bạn chỉ cần chọn giờ rồi bấm đặt.';

  @override
  String get bookingPrefillSlotGone =>
      'Giờ trợ lý AI chọn không còn trống, bạn chọn giờ khác nhé.';

  @override
  String get bookingSummaryService => 'Dịch vụ';

  @override
  String get bookingSummaryTime => 'Thời gian';

  @override
  String get bookingSummaryTimeNow => 'Ngay khi luật sư nhận';

  @override
  String get bookingSummaryChannel => 'Hình thức';

  @override
  String get bookingSummaryTotal => 'Tổng thanh toán';

  @override
  String get bookingChannelChat => 'Nhắn tin';

  @override
  String get bookingSubmitScheduled => 'Gửi yêu cầu đặt lịch';

  @override
  String get bookingSubmitInstant => 'Gửi yêu cầu tư vấn ngay';

  @override
  String get bookingRulesTitle => 'Lưu ý khi đặt lịch';

  @override
  String get bookingRuleWallet =>
      'Thanh toán bằng ví LegalMateVN. Tiền được nền tảng giữ trung gian và chỉ chuyển cho luật sư khi phiên tư vấn hoàn thành.';

  @override
  String bookingRuleRespond(int hours, int minutes) {
    return 'Luật sư phản hồi trong $hours giờ (tư vấn ngay: $minutes phút). Bị từ chối hoặc quá hạn được hoàn 100%.';
  }

  @override
  String bookingRuleCancel(int minutes) {
    return 'Huỷ trước giờ hẹn ít nhất $minutes phút được hoàn 100%.';
  }

  @override
  String get bookingRuleSummary =>
      'Sau buổi tư vấn, luật sư gửi bạn bản tóm tắt, căn cứ pháp lý và khuyến nghị.';

  @override
  String get bookingSignIn => 'Đăng nhập để đặt lịch tư vấn với luật sư.';

  @override
  String get bookingConfirmTitle => 'Xác nhận đặt lịch';

  @override
  String get bookingConfirmInstantTitle => 'Xác nhận yêu cầu tư vấn ngay';

  @override
  String get bookingConfirmDescription =>
      'Kiểm tra lại thông tin trước khi gửi yêu cầu cho luật sư.';

  @override
  String get bookingLawyer => 'Luật sư';

  @override
  String get bookingBalance => 'Số dư ví';

  @override
  String get bookingBalanceAfter => 'Số dư sau khi đặt';

  @override
  String get bookingWalletError => 'Không tải được số dư ví.';

  @override
  String bookingInsufficient(String amount) {
    return 'Số dư ví chưa đủ, bạn cần thêm $amount.';
  }

  @override
  String get bookingTopUp => 'Nạp tiền';

  @override
  String get bookingHoldNotice =>
      'Số tiền được nền tảng giữ trung gian và hoàn 100% nếu luật sư từ chối hoặc không phản hồi kịp.';

  @override
  String bookingInstantHoldNotice(int minutes) {
    return 'Số tiền sẽ được giữ lại cho tới khi buổi tư vấn kết thúc. Luật sư có $minutes phút để nhận; nếu luật sư từ chối hoặc không nhận kịp, bạn được hoàn 100%.';
  }

  @override
  String get bookingConfirm => 'Xác nhận và thanh toán';

  @override
  String get bookingConfirmInstant => 'Gửi yêu cầu';

  @override
  String get bookingBack => 'Quay lại';

  @override
  String get bookingError => 'Không gửi được yêu cầu, vui lòng thử lại.';

  @override
  String get bookingSuccessTitle => 'Đã gửi yêu cầu đặt lịch';

  @override
  String bookingSuccessBody(
    String lawyerName,
    String respondBy,
    String amount,
  ) {
    return 'Luật sư $lawyerName sẽ xác nhận trước $respondBy. $amount đang được giữ trong ví và được hoàn 100% nếu yêu cầu bị từ chối hoặc quá hạn.';
  }

  @override
  String get bookingClose => 'Đóng';

  @override
  String get bookingViewConsultation => 'Xem lịch hẹn';

  @override
  String get bookingDraftOpen => 'Mở form đặt lịch';

  @override
  String get bookingDraftNote =>
      'Bạn kiểm tra lại rồi tự bấm đặt — tiền trong ví chỉ được giữ khi bạn xác nhận.';

  @override
  String get consultationStatusRequested => 'Chờ xác nhận';

  @override
  String get consultationStatusConfirmed => 'Đã xác nhận';

  @override
  String get consultationStatusInProgress => 'Đang diễn ra';

  @override
  String get consultationStatusAwaitingSummary => 'Chờ kết quả';

  @override
  String get consultationStatusRejected => 'Bị từ chối';

  @override
  String get consultationStatusExpired => 'Quá hạn';

  @override
  String get consultationStatusCancelled => 'Đã huỷ';

  @override
  String get consultationStatusCompleted => 'Hoàn thành';

  @override
  String get consultationStatusDisputed => 'Đang khiếu nại';

  @override
  String get consultationDeletedAccount => 'Tài khoản đã xoá';

  @override
  String get consultationPaid => 'Đã thanh toán';

  @override
  String get consultationProblemTitle => 'Vấn đề cần tư vấn';

  @override
  String get consultationSignIn => 'Đăng nhập để xem lịch hẹn của bạn.';

  @override
  String consultationCancelUntil(String time) {
    return 'Huỷ được đến $time, hoàn 100%.';
  }

  @override
  String get consultationCancelInstantHint =>
      'Bạn có thể rút lại yêu cầu trước khi luật sư nhận, tiền được hoàn 100%.';

  @override
  String get consultationCancel => 'Huỷ lịch hẹn';

  @override
  String get consultationWithdraw => 'Rút lại yêu cầu';

  @override
  String get consultationCancelTitle => 'Huỷ lịch hẹn này?';

  @override
  String get consultationWithdrawTitle => 'Rút lại yêu cầu tư vấn ngay?';

  @override
  String consultationCancelDescription(String amount) {
    return '$amount sẽ được hoàn vào ví của bạn ngay.';
  }

  @override
  String get consultationReasonLabel =>
      'Lý do (không bắt buộc, luật sư sẽ thấy)';

  @override
  String get consultationCancelError =>
      'Không thực hiện được, vui lòng thử lại.';

  @override
  String consultationRefunded(String amount) {
    return 'Đã hoàn $amount vào ví của bạn.';
  }

  @override
  String consultationReason(String reason) {
    return 'Lý do: $reason';
  }

  @override
  String consultationNoticeRequested(String time) {
    return 'Đang chờ luật sư xác nhận trước $time. Nếu luật sư từ chối hoặc không phản hồi kịp, bạn được hoàn 100%.';
  }

  @override
  String get consultationNoticeInstantRequested =>
      'Đang chờ luật sư nhận yêu cầu tư vấn ngay. Còn';

  @override
  String get consultationNoticeInstantRunningOut =>
      'Luật sư chưa nhận kịp, hệ thống đang hoàn tiền cho bạn…';

  @override
  String get consultationNoticeConfirmed =>
      'Luật sư đã xác nhận. Bạn sẽ nhận thông báo nhắc lịch trước giờ hẹn.';

  @override
  String get consultationNoticeInProgress =>
      'Buổi tư vấn đang diễn ra. Sau buổi tư vấn, luật sư sẽ gửi bạn kết quả tư vấn.';

  @override
  String get consultationNoticeAwaitingSummary =>
      'Buổi tư vấn đã kết thúc và phòng tư vấn đã đóng. Luật sư sẽ gửi kết quả tư vấn cho bạn; số tiền vẫn được giữ cho tới khi đó.';

  @override
  String get consultationNoticeLawyerNoShow =>
      'Luật sư không có mặt trong buổi tư vấn nên lịch hẹn đã được huỷ.';

  @override
  String get consultationAbsenceTitle => 'Luật sư chưa có mặt';

  @override
  String consultationAbsenceWaiting(String time) {
    return 'Luật sư chưa nhắn tin hay gọi cho bạn. Nếu tới $time luật sư vẫn chưa có mặt, bạn có thể huỷ lịch hẹn và được hoàn 100%.';
  }

  @override
  String consultationAbsenceCancellable(String amount) {
    return 'Luật sư vẫn chưa nhắn tin hay gọi cho bạn. Bạn có thể huỷ lịch hẹn và được hoàn $amount vào ví.';
  }

  @override
  String get consultationAbsenceCancel => 'Huỷ và hoàn tiền';

  @override
  String get consultationAbsenceConfirmTitle => 'Huỷ vì luật sư không có mặt?';

  @override
  String consultationAbsenceConfirmMessage(String amount) {
    return 'Lịch hẹn sẽ bị huỷ, bạn được hoàn $amount vào ví ngay, và đây được tính là một lần vắng mặt của luật sư.';
  }

  @override
  String consultationNoticeCompleted(String time) {
    return 'Buổi tư vấn đã hoàn thành lúc $time.';
  }

  @override
  String get consultationNoticeDisputeRefunded =>
      'Khiếu nại của bạn đã được chấp nhận, xem số tiền hoàn ở mục Báo cáo và khiếu nại.';

  @override
  String get consultationNoticeRejected => 'Luật sư đã từ chối yêu cầu này.';

  @override
  String get consultationNoticeExpired =>
      'Luật sư không phản hồi kịp nên yêu cầu đã tự huỷ.';

  @override
  String get consultationNoticeInstantExpired =>
      'Luật sư không nhận yêu cầu kịp thời gian.';

  @override
  String get consultationNoticeCancelledByYou => 'Bạn đã huỷ lịch hẹn này.';

  @override
  String get consultationNoticeCancelledByLawyer =>
      'Luật sư đã huỷ lịch hẹn này.';

  @override
  String get consultationNoticeCancelledByAdmin =>
      'LegalMateVN đã huỷ lịch hẹn này.';

  @override
  String get consultationNoticeDisputed =>
      'Lịch hẹn đang được xử lý khiếu nại.';

  @override
  String get consultationFindAnother => 'Tìm luật sư khác đang sẵn sàng';

  @override
  String get consultationsTitle => 'Lịch hẹn của tôi';

  @override
  String get consultationsTabUpcoming => 'Sắp tới';

  @override
  String get consultationsTabPast => 'Đã qua';

  @override
  String get consultationsEmptyUpcoming => 'Bạn chưa có lịch hẹn nào sắp tới.';

  @override
  String get consultationsEmptyPast => 'Chưa có lịch hẹn nào đã qua.';

  @override
  String get consultationsBookCta => 'Đặt lịch mới';

  @override
  String get consultationsLoadError => 'Không tải được lịch hẹn.';

  @override
  String consultationsWaitingUntil(String time) {
    return 'Luật sư xác nhận trước $time';
  }

  @override
  String get consultationChatHint =>
      'Tin nhắn của phiên này nằm trong hộp thư, mở ra để trao đổi với nhau.';

  @override
  String get consultationChatOpen => 'Mở tin nhắn';

  @override
  String get consultationCallOpen => 'Gọi luật sư';

  @override
  String get consultationOutcomeTitle => 'Kết quả tư vấn';

  @override
  String get consultationOutcomeSummary => 'Tóm tắt buổi tư vấn';

  @override
  String get consultationOutcomeLegalBasis => 'Căn cứ pháp lý';

  @override
  String get consultationOutcomeRecommendations => 'Khuyến nghị';

  @override
  String get consultationRebookTitle => 'Tư vấn tiếp với luật sư này';

  @override
  String get consultationRebookHint =>
      'Phiên đã kết thúc nên phòng chat chỉ còn để đọc lại. Muốn nhắn tin hay gọi điện tiếp thì đặt một lịch mới với luật sư này.';

  @override
  String get consultationRebookCta => 'Đặt lịch tiếp';

  @override
  String get consultationRebookUnavailable =>
      'Luật sư này hiện không nhận yêu cầu tư vấn mới. Bạn có thể tìm luật sư khác cùng lĩnh vực.';

  @override
  String get consultationRebookNoService =>
      'Luật sư này hiện chưa mở gói dịch vụ nào để đặt. Bạn có thể tìm luật sư khác cùng lĩnh vực.';

  @override
  String get consultationReviewTitle => 'Đánh giá buổi tư vấn';

  @override
  String get consultationReviewPrompt =>
      'Đánh giá của bạn giúp người khác chọn đúng luật sư.';

  @override
  String get consultationReviewYours => 'Đánh giá của bạn';

  @override
  String get consultationReviewRatingRequired => 'Vui lòng chọn số sao';

  @override
  String get consultationReviewCommentLabel => 'Nhận xét (không bắt buộc)';

  @override
  String get consultationReviewCommentHint =>
      'Luật sư tư vấn có rõ ràng, đúng trọng tâm không?';

  @override
  String get consultationReviewAnonymous => 'Đánh giá ẩn danh';

  @override
  String get consultationReviewAnonymousHint =>
      'Tên của bạn không hiện trên trang luật sư. Luật sư vẫn biết đánh giá này của buổi tư vấn nào.';

  @override
  String get consultationReviewAnonymousBadge => 'Ẩn danh';

  @override
  String get consultationReviewHidden =>
      'Đánh giá đã bị quản trị viên ẩn khỏi trang luật sư.';

  @override
  String get consultationReviewSubmit => 'Gửi đánh giá';

  @override
  String get consultationReviewSave => 'Lưu thay đổi';

  @override
  String get consultationReviewEdit => 'Sửa';

  @override
  String get consultationReportsTitle => 'Báo cáo và khiếu nại';

  @override
  String consultationDisputeHint(String time) {
    return 'Nếu buổi tư vấn không như cam kết, bạn có thể khiếu nại đến $time. Thu nhập của luật sư được giữ lại cho đến khi quản trị viên xử lý.';
  }

  @override
  String get consultationReportOpen => 'Báo cáo luật sư';

  @override
  String get consultationDisputeOpen => 'Khiếu nại, yêu cầu hoàn tiền';

  @override
  String get consultationReportTitle => 'Báo cáo luật sư';

  @override
  String get consultationReportDescription =>
      'Quản trị viên sẽ xem xét và phản hồi bạn. Luật sư không thấy báo cáo này.';

  @override
  String get consultationDisputeTitle => 'Khiếu nại buổi tư vấn';

  @override
  String consultationDisputeDescription(String amount) {
    return 'Quản trị viên sẽ xem xét và có thể hoàn một phần hoặc toàn bộ $amount. Luật sư sẽ thấy nội dung khiếu nại.';
  }

  @override
  String get consultationReportCategoryLabel => 'Vấn đề';

  @override
  String get consultationReportCategoryRequired => 'Vui lòng chọn vấn đề';

  @override
  String get consultationReportDetailsLabel => 'Mô tả cụ thể';

  @override
  String get consultationDisputeLabel => 'Buổi tư vấn chưa đạt ở điểm nào?';

  @override
  String consultationReportTooShort(int min) {
    return 'Vui lòng mô tả ít nhất $min ký tự';
  }

  @override
  String get consultationReportSubmit => 'Gửi báo cáo';

  @override
  String get consultationDisputeSubmit => 'Gửi khiếu nại';

  @override
  String get consultationReportAdminAnswer => 'Phản hồi của quản trị viên';

  @override
  String consultationReportRefunded(String amount) {
    return 'Đã hoàn $amount cho bạn';
  }

  @override
  String get consultationReportCategoryMisconduct => 'Vi phạm, thái độ';

  @override
  String get consultationReportCategoryQuality => 'Chất lượng tư vấn';

  @override
  String get consultationReportCategoryDispute =>
      'Khiếu nại, yêu cầu hoàn tiền';

  @override
  String get consultationReportCategoryOther => 'Khác';

  @override
  String get consultationReportStatusOpen => 'Chờ xử lý';

  @override
  String get consultationReportStatusReviewing => 'Đang xem xét';

  @override
  String get consultationReportStatusResolved => 'Đã xử lý';

  @override
  String get consultationReportStatusDismissed => 'Bác bỏ';

  @override
  String get consultationDisputeSectionTitle => 'Khiếu nại hoàn tiền';

  @override
  String get consultationDisputeClosed =>
      'Đã hết hạn khiếu nại cho buổi tư vấn này.';

  @override
  String get consultationReportHint =>
      'Báo vi phạm, thái độ hoặc chất lượng tư vấn của luật sư. Quản trị viên xem xét, luật sư không thấy báo cáo này.';

  @override
  String get consultationsTabInProgress => 'Đang diễn ra';

  @override
  String get consultationsEmptyInProgress =>
      'Không có buổi tư vấn nào đang diễn ra.';

  @override
  String get consultationsTabAwaitingSummary => 'Chờ kết quả';

  @override
  String get consultationsEmptyAwaitingSummary =>
      'Không có buổi tư vấn nào đang chờ luật sư gửi kết quả.';

  @override
  String get lawyerAvailableNow => 'Sẵn sàng tư vấn ngay';

  @override
  String get lawyerAvailableNowHint =>
      'Bật để khách có thể yêu cầu tư vấn ngay với bạn.';

  @override
  String get lawyerAvailableNowOffline =>
      'Bạn đang offline. Kéo xuống để làm mới hoặc mở lại ứng dụng để kết nối.';

  @override
  String get lawyerAvailableNowFailed =>
      'Không đổi được trạng thái. Vui lòng thử lại.';

  @override
  String get lawyerTodoTitle => 'Việc cần làm';

  @override
  String get lawyerTodoEmpty => 'Không có việc nào đang chờ bạn.';

  @override
  String lawyerTodoRequests(int count) {
    return '$count yêu cầu chờ bạn trả lời';
  }

  @override
  String lawyerTodoOutcome(int count) {
    return '$count phiên đã kết thúc đang chờ bạn gửi kết quả';
  }

  @override
  String lawyerTodoUpcoming(int count) {
    return '$count buổi tư vấn đã nhận';
  }

  @override
  String get lawyerTodoNext => 'Tiếp theo';

  @override
  String get lawyerTodoLoadError => 'Không tải được việc cần làm.';

  @override
  String get lawyerEarningsAvailable => 'Rút được';

  @override
  String get lawyerEarningsPending => 'Đang chờ';

  @override
  String lawyerEarningsPendingNext(String date) {
    return 'Khoản gần nhất về ví $date.';
  }

  @override
  String lawyerEarningsUpcoming(int count, String amount) {
    return '$count phiên đang diễn ra sẽ mang lại $amount nếu hoàn thành. Tiền này đang giữ hộ, chưa phải của bạn.';
  }

  @override
  String get lawyerConsultationsTitle => 'Lịch hẹn';

  @override
  String get lawyerConsultationsTabRequests => 'Yêu cầu mới';

  @override
  String get lawyerConsultationsEmptyRequests =>
      'Không có yêu cầu nào đang chờ bạn trả lời.';

  @override
  String get lawyerConsultationsEmptyUpcoming =>
      'Chưa có buổi tư vấn nào sắp tới.';

  @override
  String get lawyerConsultationsEmptyInProgress =>
      'Không có buổi tư vấn nào đang diễn ra.';

  @override
  String get lawyerConsultationsTabAwaitingSummary => 'Chờ gửi kết quả';

  @override
  String get lawyerConsultationsEmptyAwaitingSummary =>
      'Không có buổi tư vấn nào đang chờ bạn gửi kết quả.';

  @override
  String get lawyerConsultationsEmptyPast => 'Chưa có buổi tư vấn nào đã qua.';

  @override
  String lawyerConsultationsAnswerBy(String time) {
    return 'Trả lời trước $time';
  }

  @override
  String get lawyerConsultationEarning => 'Bạn nhận';

  @override
  String get lawyerConsultationClient => 'Khách hàng';

  @override
  String get lawyerConsultationClientPays => 'Khách trả';

  @override
  String get lawyerConsultationPlatformFee => 'Phí nền tảng';

  @override
  String get lawyerConsultationAccept => 'Nhận lịch';

  @override
  String get lawyerConsultationReject => 'Từ chối';

  @override
  String get lawyerConsultationCancel => 'Huỷ lịch';

  @override
  String get lawyerConsultationRejectTitle => 'Từ chối yêu cầu này?';

  @override
  String get lawyerConsultationRejectDescription =>
      'Khách hàng được hoàn 100% ngay.';

  @override
  String get lawyerConsultationCancelTitle => 'Huỷ lịch đã nhận?';

  @override
  String get lawyerConsultationCancelDescription =>
      'Khách hàng được hoàn 100% và lần huỷ này được tính vào hồ sơ của bạn.';

  @override
  String get lawyerConsultationReasonOptional =>
      'Lý do (không bắt buộc, khách hàng sẽ thấy)';

  @override
  String get lawyerConsultationReasonRequired => 'Lý do (khách hàng sẽ thấy)';

  @override
  String get lawyerConsultationReasonMissing =>
      'Vui lòng cho khách hàng biết lý do';

  @override
  String get lawyerConsultationActionError =>
      'Không thực hiện được, vui lòng thử lại.';

  @override
  String get lawyerOutcomeOpen => 'Gửi kết quả tư vấn';

  @override
  String get lawyerOutcomeDescription =>
      'Khách hàng sẽ lưu lại kết quả này. Gửi xong, phiên tư vấn hoàn thành và thu nhập chuyển vào số dư chờ của bạn.';

  @override
  String get lawyerOutcomeSubmit => 'Gửi và hoàn thành';

  @override
  String get lawyerOutcomeIncomplete => 'Vui lòng điền đủ ba mục.';

  @override
  String get lawyerOutcomeSummaryHint =>
      'Những gì đã trao đổi và kết luận chính.';

  @override
  String get lawyerOutcomeLegalBasisHint =>
      'Văn bản, điều khoản pháp luật áp dụng.';

  @override
  String get lawyerOutcomeRecommendationsHint =>
      'Khách hàng nên làm gì tiếp theo.';

  @override
  String lawyerNoticeRequested(String time) {
    return 'Khách hàng đang chờ bạn xác nhận trước $time. Quá hạn, yêu cầu tự huỷ và khách được hoàn tiền.';
  }

  @override
  String get lawyerNoticeInstantRequested =>
      'Khách hàng đang chờ bạn nhận yêu cầu tư vấn ngay. Còn';

  @override
  String get lawyerNoticeConfirmed =>
      'Bạn đã nhận lịch. Phiên tư vấn tự bắt đầu đúng giờ hẹn; hai bên nhận nhắc lịch trước đó.';

  @override
  String get lawyerNoticeInProgress =>
      'Phiên đang diễn ra. Trao đổi với khách trong phòng tin nhắn; sau buổi tư vấn, gửi kết quả tư vấn để hoàn thành phiên.';

  @override
  String get lawyerNoticeOverdue =>
      'Đã hết giờ tư vấn. Gửi kết quả tư vấn để hoàn thành phiên và nhận thu nhập.';

  @override
  String lawyerNoticeReleased(String amount, String time) {
    return 'Đã hoàn thành. $amount đang chờ đến $time rồi chuyển vào số dư rút được.';
  }

  @override
  String lawyerNoticeSettled(String amount) {
    return 'Đã hoàn thành. $amount đã chuyển vào số dư rút được.';
  }

  @override
  String get lawyerNoticeFullyRefunded =>
      'Khiếu nại được chấp nhận: hoàn toàn bộ cho khách hàng, bạn không nhận thu nhập phiên này.';

  @override
  String lawyerNoticePartlyRefunded(String refund) {
    return 'Khiếu nại được chấp nhận một phần: hoàn $refund cho khách hàng, phần thu nhập còn lại đã chuyển vào số dư rút được.';
  }

  @override
  String get lawyerNoticeRejected =>
      'Bạn đã từ chối yêu cầu này. Khách hàng đã được hoàn tiền.';

  @override
  String get lawyerNoticeExpired =>
      'Yêu cầu đã tự huỷ vì không được trả lời kịp. Khách hàng đã được hoàn tiền.';

  @override
  String get lawyerNoticeCancelledByYou =>
      'Bạn đã huỷ lịch hẹn này. Khách hàng đã được hoàn tiền.';

  @override
  String get lawyerNoticeCancelledByClient => 'Khách hàng đã huỷ lịch hẹn này.';

  @override
  String get lawyerNoticeNoShow =>
      'Lịch hẹn bị huỷ vì bạn không nhắn tin hay gọi cho khách trong buổi tư vấn. Khách hàng đã được hoàn tiền và lần vắng mặt được ghi vào hồ sơ.';

  @override
  String get lawyerNoticeCancelledByAdmin =>
      'LegalMateVN đã huỷ lịch hẹn này. Khách hàng đã được hoàn tiền.';

  @override
  String get lawyerNoticeDisputed => 'Khách hàng đang khiếu nại phiên này.';

  @override
  String get lawyerDisputeTitle => 'Khiếu nại của khách hàng';

  @override
  String get lawyerClientReviewTitle => 'Đánh giá của khách hàng';

  @override
  String get lawyerInstantTitle => 'Có yêu cầu tư vấn ngay';

  @override
  String lawyerInstantDescription(String name) {
    return '$name muốn được tư vấn ngay. Còn';
  }

  @override
  String get lawyerInstantTimeUp => 'đã hết giờ nhận';

  @override
  String get lawyerInstantLater => 'Để sau';

  @override
  String get lawyerInstantAccept => 'Nhận và bắt đầu';

  @override
  String get lawyerConsultationCallClient => 'Gọi khách';

  @override
  String get lawyerConsultationProblemTitle => 'Vấn đề cần tư vấn';

  @override
  String get lawyerServicesSubtitle =>
      'Các gói tư vấn khách hàng chọn khi đặt lịch trên trang hồ sơ của bạn.';

  @override
  String get lawyerServicesLoadError => 'Không tải được danh sách dịch vụ.';

  @override
  String get lawyerServicesNotListed =>
      'Hồ sơ chưa được duyệt nên khách hàng chưa thấy dịch vụ của bạn. Bạn vẫn có thể chuẩn bị trước.';

  @override
  String lawyerServicesRules(String min, String max, int step, String fee) {
    return 'Giá từ $min đến $max, thời lượng theo bước $step phút. Nền tảng thu phí $fee% trên mỗi phiên.';
  }

  @override
  String get lawyerServicesAdd => 'Thêm dịch vụ';

  @override
  String get lawyerServicesEmpty =>
      'Bạn chưa có dịch vụ nào. Thêm ít nhất một dịch vụ để khách hàng đặt lịch được.';

  @override
  String get lawyerServicesNoAreas =>
      'Hãy chọn lĩnh vực hành nghề trong Hồ sơ hành nghề trước khi thêm dịch vụ.';

  @override
  String get lawyerServicesInactive => 'Đã tắt';

  @override
  String get lawyerServicesToggle => 'Nhận đặt dịch vụ này';

  @override
  String get lawyerServicesToggleError => 'Không đổi được trạng thái dịch vụ.';

  @override
  String get lawyerServiceAddTitle => 'Thêm dịch vụ';

  @override
  String get lawyerServiceEditTitle => 'Sửa dịch vụ';

  @override
  String get lawyerServiceFormHint =>
      'Tên và giá được chốt vào từng lượt đặt, nên sửa sau này không ảnh hưởng các lịch đã đặt.';

  @override
  String get lawyerServiceName => 'Tên dịch vụ';

  @override
  String get lawyerServiceNameHint => 'VD: Tư vấn tranh chấp đất đai';

  @override
  String get lawyerServiceArea => 'Lĩnh vực';

  @override
  String get lawyerServiceChannel => 'Hình thức';

  @override
  String get lawyerServiceCall => 'Cho phép gọi điện';

  @override
  String get lawyerServiceCallHint =>
      'Khách luôn nhắn tin được; bật mục này thì họ có thể chọn gọi điện khi đặt lịch.';

  @override
  String get lawyerServiceDuration => 'Thời lượng';

  @override
  String get lawyerServicePrice => 'Giá (VNĐ)';

  @override
  String lawyerServicePriceHint(String min, String max) {
    return 'Từ $min đến $max';
  }

  @override
  String get lawyerServiceModes => 'Cách khách đặt';

  @override
  String get lawyerServiceScheduled => 'Đặt lịch hẹn';

  @override
  String get lawyerServiceScheduledHint =>
      'Khách chọn giờ trong lịch rảnh của bạn';

  @override
  String get lawyerServiceInstant => 'Tư vấn ngay';

  @override
  String get lawyerServiceInstantHint =>
      'Khách gửi yêu cầu khi bạn bật Sẵn sàng tư vấn ngay';

  @override
  String get lawyerServiceDescription => 'Mô tả (không bắt buộc)';

  @override
  String get lawyerServiceDescriptionHint =>
      'Nội dung tư vấn, giấy tờ khách nên chuẩn bị...';

  @override
  String get lawyerServiceSave => 'Lưu dịch vụ';

  @override
  String get lawyerServiceRequired =>
      'Vui lòng nhập tên dịch vụ, chọn lĩnh vực và nhập giá.';

  @override
  String get lawyerServiceModeError => 'Chọn ít nhất một cách đặt.';

  @override
  String lawyerServicePriceError(String min, String max) {
    return 'Giá phải từ $min đến $max.';
  }

  @override
  String get lawyerServiceSaveError =>
      'Không lưu được dịch vụ, vui lòng thử lại.';

  @override
  String get lawyerServiceEdit => 'Sửa';

  @override
  String get lawyerServiceDelete => 'Xoá';

  @override
  String get lawyerServiceDeleteTitle => 'Xoá dịch vụ này?';

  @override
  String lawyerServiceDeleteBody(String name) {
    return '$name. Chỉ xoá được dịch vụ chưa có ai đặt. Dịch vụ đã có lượt đặt thì hãy tắt để khách không đặt thêm.';
  }

  @override
  String get lawyerServiceDeleteConfirm => 'Xoá dịch vụ';

  @override
  String get lawyerServiceDeleteError => 'Không xoá được dịch vụ.';

  @override
  String get lawyerServiceNotFound => 'Không tìm thấy dịch vụ này.';

  @override
  String get lawyerScheduleSubtitle =>
      'Mở các khung giờ bạn nhận tư vấn. Khách chỉ đặt được giờ nằm trong các khung này.';

  @override
  String get lawyerScheduleLoadError => 'Không tải được lịch rảnh.';

  @override
  String get lawyerScheduleNotListed =>
      'Hồ sơ chưa được duyệt nên khách hàng chưa thấy lịch của bạn.';

  @override
  String get lawyerScheduleAddTitle => 'Mở khung giờ';

  @override
  String lawyerScheduleRules(int step, int days) {
    return 'Giờ theo bước $step phút, trong $days ngày tới.';
  }

  @override
  String get lawyerSchedulePickDays => 'Chọn ngày';

  @override
  String get lawyerSchedulePickDaysHint =>
      'Chọn nhiều ngày (có thể qua tháng sau) để mở cùng một khung giờ.';

  @override
  String get lawyerScheduleWeekdays => 'Thứ 2 – Thứ 6';

  @override
  String get lawyerScheduleClearDays => 'Bỏ chọn';

  @override
  String get lawyerScheduleToday => 'Hôm nay';

  @override
  String get lawyerScheduleFrom => 'Từ';

  @override
  String get lawyerScheduleTo => 'Đến';

  @override
  String get lawyerScheduleAddOne => 'Mở khung giờ';

  @override
  String lawyerScheduleAddMany(int count) {
    return 'Mở cho $count ngày';
  }

  @override
  String get lawyerScheduleNoDays => 'Chọn ít nhất một ngày.';

  @override
  String get lawyerScheduleRangeError => 'Giờ kết thúc phải sau giờ bắt đầu.';

  @override
  String get lawyerScheduleSaveError => 'Không mở được khung giờ.';

  @override
  String lawyerScheduleAdded(int count) {
    return 'Đã mở khung giờ cho $count ngày.';
  }

  @override
  String get lawyerScheduleUpcoming => 'Các khung giờ đã mở';

  @override
  String lawyerScheduleEmpty(int days) {
    return 'Bạn chưa mở khung giờ nào trong $days ngày tới.';
  }

  @override
  String get lawyerScheduleDayEmpty => 'Chưa mở';

  @override
  String lawyerScheduleBooked(int count) {
    return '$count lịch hẹn';
  }

  @override
  String get lawyerScheduleDelete => 'Xoá khung giờ';

  @override
  String get lawyerScheduleDeleteBooked =>
      'Xoá khung giờ và huỷ các lịch hẹn bên trong';

  @override
  String get lawyerScheduleDeleteError => 'Không xoá được khung giờ.';

  @override
  String get lawyerScheduleForceTitle => 'Xoá khung giờ có lịch hẹn';

  @override
  String lawyerScheduleForceDescription(String label, int count) {
    return 'Khung giờ $label có $count lịch hẹn. Yêu cầu chưa trả lời sẽ bị từ chối, lịch đã nhận sẽ bị huỷ và tính vào số lần huỷ của bạn. Khách được hoàn 100% và nhận lý do dưới đây.';
  }

  @override
  String get lawyerScheduleForceReason => 'Lý do (gửi cho khách)';

  @override
  String lawyerScheduleForceConfirm(int count) {
    return 'Huỷ $count lịch hẹn và xoá';
  }

  @override
  String get lawyerScheduleForceItemLocked => 'Không huỷ được nữa';

  @override
  String get lawyerScheduleForceLocked =>
      'Có lịch hẹn đã bắt đầu hoặc đã quá hạn huỷ nên chưa xoá được khung giờ này.';

  @override
  String lawyerScheduleForceDone(int count) {
    return 'Đã xoá khung giờ và huỷ $count lịch hẹn, khách đã được hoàn tiền.';
  }

  @override
  String get lawyerScheduleWeekHeader => 'T2,T3,T4,T5,T6,T7,CN';

  @override
  String get lawyerSchedulePrevMonth => 'Tháng trước';

  @override
  String get lawyerScheduleNextMonth => 'Tháng sau';

  @override
  String get lawyerScheduleLegendOpen => 'Chọn được';

  @override
  String get lawyerScheduleLegendPicked => 'Đang chọn';

  @override
  String get lawyerScheduleLegendClosed => 'Không chọn được';

  @override
  String get lawyerScheduleLegendHasHours => 'Đã có khung giờ';

  @override
  String get practiceLoadError => 'Không thể tải hồ sơ hành nghề.';

  @override
  String get practiceIntro =>
      'Hoàn thiện hồ sơ hành nghề và gửi để quản trị viên kiểm duyệt.';

  @override
  String get practicePreviewAction => 'Xem trang công khai';

  @override
  String get practiceStatusTitle => 'Trạng thái hồ sơ';

  @override
  String get practiceStatusDraft => 'Nháp';

  @override
  String get practiceStatusPending => 'Chờ duyệt';

  @override
  String get practiceStatusApproved => 'Đã duyệt';

  @override
  String get practiceStatusRejected => 'Bị từ chối';

  @override
  String get practiceStatusDraftBody =>
      'Hồ sơ chưa được gửi. Hoàn thành các mục bên dưới rồi bấm \"Gửi duyệt\".';

  @override
  String get practiceStatusPendingBody =>
      'Hồ sơ đang được quản trị viên kiểm duyệt. Bạn chưa thể chỉnh sửa trong thời gian này.';

  @override
  String get practiceStatusApprovedBody =>
      'Hồ sơ đã được duyệt. Người dùng có thể tìm thấy và thuê bạn.';

  @override
  String get practiceStatusRejectedBody =>
      'Hồ sơ bị từ chối. Hãy chỉnh sửa theo lý do bên dưới rồi gửi duyệt lại.';

  @override
  String practiceSubmittedAt(String time) {
    return 'Gửi lúc $time';
  }

  @override
  String practiceRejectionReason(String reason) {
    return 'Lý do: $reason';
  }

  @override
  String get practiceChecklistTitle => 'Cần hoàn thành trước khi gửi duyệt';

  @override
  String get practiceChecklistComplete =>
      'Hồ sơ đã đủ thông tin, bạn có thể gửi duyệt';

  @override
  String get practiceSubmit => 'Gửi duyệt';

  @override
  String get practiceResubmit => 'Gửi duyệt lại';

  @override
  String get practiceSubmitError => 'Không thể gửi hồ sơ, vui lòng thử lại.';

  @override
  String get practiceSubmitted =>
      'Đã gửi hồ sơ, quản trị viên sẽ kiểm duyệt sớm.';

  @override
  String get practiceRequirementBio => 'Giới thiệu bản thân';

  @override
  String get practiceRequirementYears => 'Số năm kinh nghiệm';

  @override
  String get practiceRequirementLicenseNumber => 'Số chứng chỉ hành nghề';

  @override
  String get practiceRequirementBarAssociation => 'Đoàn luật sư';

  @override
  String get practiceRequirementAreas => 'Ít nhất 1 lĩnh vực';

  @override
  String get practiceRequirementLicenseDocument =>
      'Ảnh/bản scan chứng chỉ hành nghề';

  @override
  String get practiceRequirementBarCardDocument => 'Ảnh/bản scan thẻ luật sư';

  @override
  String get practiceInfoTitle => 'Thông tin hành nghề';

  @override
  String get practiceInfoSubtitle =>
      'Thông tin này hiển thị trên hồ sơ công khai sau khi được duyệt.';

  @override
  String get practiceInfoLocked =>
      'Hồ sơ đang chờ duyệt nên tạm khóa chỉnh sửa.';

  @override
  String get practiceLicenseNumber => 'Số chứng chỉ hành nghề';

  @override
  String get practiceBarAssociationHint => 'VD: Đoàn Luật sư TP. Hồ Chí Minh';

  @override
  String get practiceInfoApproved =>
      'Hồ sơ đã được duyệt và đang hiển thị như dưới đây.';

  @override
  String get practiceInfoApprovedHint =>
      'Muốn thay đổi bất kỳ thông tin nào, hãy tạo yêu cầu ở mục Cập nhật hồ sơ hành nghề bên dưới. Hồ sơ giữ nguyên cho đến khi quản trị viên duyệt.';

  @override
  String get practiceYears => 'Số năm kinh nghiệm';

  @override
  String get practiceYearsInvalid =>
      'Số năm kinh nghiệm phải là số nguyên từ 0 đến 70';

  @override
  String get practiceProvince => 'Tỉnh/thành phố';

  @override
  String get practiceProvinceHint => 'VD: TP. Hồ Chí Minh';

  @override
  String get practiceLawFirm => 'Văn phòng/công ty luật';

  @override
  String get practiceLawFirmHint => 'Không bắt buộc';

  @override
  String get practiceBio => 'Giới thiệu';

  @override
  String get practiceBioHint =>
      'Kinh nghiệm, thế mạnh và các vụ việc tiêu biểu của bạn...';

  @override
  String practiceBioCount(int count, int max) {
    return '$count/$max ký tự';
  }

  @override
  String get practiceAreasLabel => 'Lĩnh vực tư vấn';

  @override
  String practiceAreasHint(int max) {
    return 'Chọn tối đa $max lĩnh vực.';
  }

  @override
  String get practiceSave => 'Lưu thông tin';

  @override
  String get practiceSaved => 'Đã lưu thông tin hành nghề.';

  @override
  String get practiceSaveError => 'Không thể lưu thông tin, vui lòng thử lại.';

  @override
  String get practiceExperienceTitle => 'Học vấn & công tác';

  @override
  String get practiceExperienceSubtitle =>
      'Quá trình đào tạo và làm việc hiển thị trên hồ sơ.';

  @override
  String get practiceExperienceEmpty => 'Chưa có mục nào.';

  @override
  String get practiceExperienceAdd => 'Thêm';

  @override
  String get practiceExperienceAddTitle => 'Thêm học vấn/công tác';

  @override
  String get practiceExperienceEditTitle => 'Sửa học vấn/công tác';

  @override
  String get practiceExperienceEdit => 'Sửa';

  @override
  String get practiceExperienceDelete => 'Xóa';

  @override
  String get practiceExperienceFormHint =>
      'Bỏ trống ngày kết thúc nếu bạn vẫn đang học/làm việc tại đây.';

  @override
  String get practiceExperienceEducation => 'Học vấn';

  @override
  String get practiceExperienceWork => 'Công tác';

  @override
  String get practiceExperienceDegree => 'Bằng cấp';

  @override
  String get practiceExperiencePosition => 'Chức danh';

  @override
  String get practiceExperienceSchool => 'Trường/cơ sở đào tạo';

  @override
  String get practiceExperienceOrganization => 'Nơi công tác';

  @override
  String get practiceExperienceFrom => 'Từ ngày';

  @override
  String get practiceExperienceTo => 'Đến ngày';

  @override
  String get practiceExperienceToHint => 'Để trống nếu đang tiếp tục';

  @override
  String get practiceExperienceRequired =>
      'Vui lòng nhập đủ tên và nơi học/công tác.';

  @override
  String get practiceExperienceDateRange =>
      'Ngày kết thúc phải sau ngày bắt đầu.';

  @override
  String get practiceExperienceSave => 'Lưu';

  @override
  String get practiceExperienceSaveError => 'Không thể lưu, vui lòng thử lại.';

  @override
  String get practiceExperienceDeleteTitle => 'Xóa mục này?';

  @override
  String practiceExperienceDeleteBody(String title, String organization) {
    return '$title — $organization';
  }

  @override
  String get practiceExperienceDeleteError =>
      'Không thể xóa, vui lòng thử lại.';

  @override
  String get practiceExperienceAddress => 'Địa chỉ nơi công tác';

  @override
  String get practiceExperienceAddressHint =>
      'Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành phố';

  @override
  String get practiceExperienceAddressRequiredHint =>
      'Bắt buộc với nơi bạn đang công tác. Quản trị viên sẽ kiểm tra và có thể liên hệ để xác minh.';

  @override
  String get practiceExperienceAddressOptionalHint =>
      'Không bắt buộc với nơi đã nghỉ.';

  @override
  String get practiceExperienceAddressRequired =>
      'Vui lòng nhập địa chỉ nơi bạn đang công tác.';

  @override
  String get practiceExperienceLocked =>
      'Học vấn và công tác đã được duyệt. Muốn thêm, sửa hoặc gỡ, hãy gửi yêu cầu ở mục Cập nhật hồ sơ hành nghề bên dưới.';

  @override
  String get practiceDocumentsTitle => 'Giấy tờ hành nghề';

  @override
  String get practiceDocumentsSubtitle =>
      'Chỉ quản trị viên và bạn xem được các giấy tờ này.';

  @override
  String get practiceDocumentsLocked =>
      'Giấy tờ chỉ thay đổi được khi hồ sơ ở trạng thái nháp hoặc bị từ chối.';

  @override
  String get practiceDocumentRequired => 'Bắt buộc';

  @override
  String get practiceDocumentLicense => 'Chứng chỉ hành nghề';

  @override
  String get practiceDocumentBarCard => 'Thẻ luật sư';

  @override
  String get practiceDocumentIdCard => 'CCCD';

  @override
  String get practiceDocumentDegree => 'Bằng cấp';

  @override
  String get practiceDocumentOther => 'Giấy tờ khác';

  @override
  String get practiceDocumentUpload => 'Tải lên';

  @override
  String practiceDocumentUploadTitle(String type) {
    return 'Tải lên: $type';
  }

  @override
  String get practiceDocumentPickFile => 'Chọn tệp PDF hoặc ảnh';

  @override
  String get practiceDocumentTakePhoto => 'Chụp ảnh';

  @override
  String get practiceDocumentFormatHint =>
      'PDF, JPEG, PNG hoặc WEBP, tối đa 10MB mỗi file.';

  @override
  String get practiceDocumentTypeNotAllowed =>
      'Chỉ chấp nhận file PDF, JPEG, PNG hoặc WEBP.';

  @override
  String get practiceDocumentTooLarge =>
      'Kích thước file không được vượt quá 10MB.';

  @override
  String get practiceDocumentEmpty => 'File rỗng, vui lòng chọn file khác.';

  @override
  String get practiceDocumentUploadError =>
      'Không thể tải file lên, vui lòng thử lại.';

  @override
  String practiceDocumentUploaded(String name) {
    return 'Đã tải lên $name.';
  }

  @override
  String get practiceDocumentView => 'Xem';

  @override
  String get practiceDocumentViewError =>
      'Không thể mở file, vui lòng thử lại.';

  @override
  String get practiceDocumentDelete => 'Xóa';

  @override
  String get practiceDocumentDeleteTitle => 'Xóa giấy tờ này?';

  @override
  String get practiceDocumentDeleteError =>
      'Không thể xóa giấy tờ, vui lòng thử lại.';

  @override
  String practiceDocumentMeta(String size, String date) {
    return '$size · $date';
  }

  @override
  String get practiceDocumentPreviousTitle => 'Giấy tờ cũ đã được thay thế';

  @override
  String get practiceDocumentPreviousHint =>
      'Vẫn được lưu lại để đối chiếu, không còn hiệu lực trên hồ sơ.';

  @override
  String practiceDocumentReplacedOn(String name, String date) {
    return '$name · thay thế ngày $date';
  }

  @override
  String get credentialUpdateTitle => 'Cập nhật hồ sơ hành nghề';

  @override
  String get credentialUpdateSubtitle =>
      'Mọi thay đổi của hồ sơ đã duyệt (giới thiệu, kinh nghiệm, lĩnh vực, chứng chỉ, đoàn luật sư, học vấn, công tác, giấy tờ) đều qua một yêu cầu. Hồ sơ hiện tại giữ nguyên cho đến khi quản trị viên duyệt.';

  @override
  String get credentialUpdateBioChanged =>
      'Phần giới thiệu đã được sửa so với bản đang hiển thị.';

  @override
  String get credentialUpdateStart => 'Tạo yêu cầu cập nhật';

  @override
  String get credentialUpdateActionError =>
      'Không thể thực hiện, vui lòng thử lại.';

  @override
  String credentialUpdateLastRejected(String reason) {
    return 'Yêu cầu cập nhật gần nhất bị từ chối: $reason';
  }

  @override
  String credentialUpdateLastApproved(String time) {
    return 'Yêu cầu cập nhật gần nhất đã được duyệt lúc $time';
  }

  @override
  String credentialUpdatePending(String time) {
    return 'Yêu cầu đang chờ quản trị viên duyệt. Gửi lúc $time';
  }

  @override
  String credentialUpdateCurrentValue(String value) {
    return 'Hiện tại: $value';
  }

  @override
  String get credentialUpdateCurrent => 'Hiện tại';

  @override
  String get credentialUpdateProposed => 'Đề xuất';

  @override
  String get credentialUpdateBefore => 'Cũ';

  @override
  String get credentialUpdateAfter => 'Mới';

  @override
  String get credentialUpdateUnchanged => 'Không đổi';

  @override
  String get credentialUpdateSaveFields => 'Lưu thay đổi';

  @override
  String get credentialUpdateCurrentDocuments => 'Giấy tờ đang có hiệu lực';

  @override
  String get credentialUpdateReplaceHint =>
      'Đánh dấu giấy tờ cần thay. Sau khi được duyệt, giấy tờ cũ vẫn được lưu lại làm bản cũ.';

  @override
  String get credentialUpdateReplace => 'Thay thế';

  @override
  String get credentialUpdateNewDocuments => 'Giấy tờ mới';

  @override
  String get credentialUpdateNoNewDocuments => 'Không có giấy tờ mới.';

  @override
  String get credentialUpdateReplacedDocuments => 'Giấy tờ được thay thế';

  @override
  String get credentialUpdateNoReplacedDocuments => 'Không thay giấy tờ nào.';

  @override
  String get credentialUpdateNewBadge => 'Mới';

  @override
  String get credentialUpdateOldBadge => 'Bản cũ · vẫn được lưu';

  @override
  String get credentialUpdateDocumentType => 'Loại giấy tờ';

  @override
  String get credentialUpdateUploadNew => 'Tải giấy tờ mới';

  @override
  String credentialUpdateWouldMiss(String items) {
    return 'Sau khi cập nhật, hồ sơ sẽ thiếu: $items';
  }

  @override
  String get credentialUpdateSubmit => 'Gửi duyệt cập nhật';

  @override
  String get credentialUpdateCancel => 'Hủy yêu cầu';

  @override
  String get credentialUpdateCancelTitle => 'Hủy yêu cầu cập nhật?';

  @override
  String get credentialUpdateCancelBody =>
      'Các giấy tờ mới trong yêu cầu sẽ bị xóa. Hồ sơ hiện tại không thay đổi.';

  @override
  String get credentialUpdateCurrentExperiences =>
      'Học vấn & công tác đang hiển thị';

  @override
  String get credentialUpdateExperienceHint =>
      'Bấm Sửa để đề xuất bản mới (mục cũ được gỡ khi yêu cầu được duyệt), hoặc đánh dấu Gỡ để bỏ một mục. Nên tải kèm bằng cấp hoặc giấy tờ chứng minh ở phần giấy tờ mới.';

  @override
  String get credentialUpdateRemove => 'Gỡ';

  @override
  String get credentialUpdateAddExperience => 'Thêm học vấn/công tác';

  @override
  String get credentialUpdateEditExperienceTitle => 'Đề xuất bản mới';

  @override
  String get credentialUpdateExperienceFormHint =>
      'Mục này chỉ hiển thị trên hồ sơ sau khi quản trị viên duyệt yêu cầu. Bỏ trống ngày kết thúc nếu bạn vẫn đang học/làm việc tại đây.';

  @override
  String get credentialUpdateNewExperiences => 'Học vấn & công tác mới';

  @override
  String get credentialUpdateNoNewExperiences => 'Không thêm mục nào.';

  @override
  String get credentialUpdateRemovedExperiences => 'Học vấn & công tác được gỡ';

  @override
  String get credentialUpdateRemovedBadge => 'Gỡ khỏi hồ sơ · vẫn được lưu';

  @override
  String get credentialUpdateNoRemovedExperiences => 'Không gỡ mục nào.';

  @override
  String get lawyerPreviewBanner =>
      'Bạn đang xem trang của mình như khách hàng thấy';

  @override
  String get lawyerPreviewNotListed =>
      'Hồ sơ chưa được duyệt nên khách hàng chưa thấy trang này. Đây là bản xem trước.';

  @override
  String get lawyerPreviewBookingNotice =>
      'Bản xem trước: khách hàng chọn dịch vụ, thời gian và gửi yêu cầu tư vấn tại đây.';

  @override
  String get lawyerPreviewLoadError => 'Không tải được trang xem trước.';

  @override
  String get lawyerEarningsLoadError =>
      'Không tải được thu nhập. Vui lòng thử lại.';

  @override
  String get lawyerEarningsAvailableHint =>
      'Đã qua thời hạn khiếu nại, rút bất cứ lúc nào.';

  @override
  String get lawyerEarningsPendingHint =>
      'Thu nhập còn trong thời hạn khiếu nại của khách.';

  @override
  String get lawyerEarningsTotalEarned => 'Tổng thu nhập';

  @override
  String lawyerEarningsTotalEarnedHint(int count) {
    return 'Từ $count phiên đã hoàn thành';
  }

  @override
  String get lawyerEarningsTotalFee => 'Phí nền tảng đã trả';

  @override
  String get lawyerEarningsTotalFeeHint => 'Đã trừ sẵn trong các phiên trên';

  @override
  String get lawyerEarningsEmpty => 'Chưa có phiên tư vấn nào ở mục này.';

  @override
  String get lawyerEarningsTabAll => 'Tất cả';

  @override
  String get lawyerEarningsTabSettled => 'Đã nhận';

  @override
  String get lawyerEarningsTabReleased => 'Đang chờ';

  @override
  String get lawyerEarningsTabHeld => 'Đang giữ';

  @override
  String get lawyerEarningsTabDisputed => 'Bị hoàn một phần';

  @override
  String get lawyerEarningsStateHeld => 'Đang giữ';

  @override
  String get lawyerEarningsStateReleased => 'Chờ hết hạn khiếu nại';

  @override
  String get lawyerEarningsStateSettled => 'Đã vào ví';

  @override
  String get lawyerEarningsStateRefunded => 'Đã hoàn khách';

  @override
  String get lawyerEarningsStatePartiallyRefunded => 'Hoàn một phần';

  @override
  String lawyerEarningsSettleOn(String date) {
    return 'Về ví $date';
  }

  @override
  String lawyerEarningsBreakdown(String price, String fee) {
    return 'Giá $price · phí $fee';
  }

  @override
  String get lawyerAssistantName => 'LegalMateVN AI';

  @override
  String get lawyerAssistantSubtitle => 'Trợ lý AI cho luật sư';

  @override
  String get lawyerAssistantOpen => 'Hỏi Trợ lý AI';

  @override
  String lawyerAssistantGreeting(String name) {
    return 'Chào luật sư $name 👋';
  }

  @override
  String get lawyerAssistantWelcome =>
      'Hỏi về lịch hẹn, khách hàng, thu nhập của bạn, hoặc hỏi luật.';

  @override
  String get lawyerAssistantQSchedule => 'Hôm nay tôi có lịch nào?';

  @override
  String get lawyerAssistantQEarnings =>
      'Thu nhập tháng này so với tháng trước thế nào?';

  @override
  String get lawyerAssistantQPending => 'Có yêu cầu nào đang chờ tôi không?';

  @override
  String get lawyerAssistantQClients => 'Khách nào quay lại nhiều nhất?';

  @override
  String get answerSeeDetails => 'Xem chi tiết';

  @override
  String get answerPdfFallback =>
      'Không xem được câu trả lời trong ứng dụng lúc này. Bạn vẫn có thể lưu hoặc chia sẻ file Word để mở bằng ứng dụng khác.';

  @override
  String get legalTermsOfUse => 'Điều khoản sử dụng';

  @override
  String get legalPrivacyPolicy => 'Chính sách bảo mật';

  @override
  String get legalLawyerTerms => 'Quy định dành cho luật sư';

  @override
  String get legalSectionTitle => 'Điều khoản & chính sách';

  @override
  String get legalSectionHint => 'Điều khoản sử dụng, chính sách bảo mật';

  @override
  String get legalAgreePrefix => 'Tôi đã đọc và đồng ý với';

  @override
  String get legalAnd => 'và';

  @override
  String get legalRequired => 'Bạn cần đồng ý với các điều khoản để đăng ký.';

  @override
  String legalAcceptedOn(String version, String date) {
    return 'Bạn đã đồng ý phiên bản $version vào ngày $date.';
  }

  @override
  String get legalLoadError => 'Không tải được văn bản. Vui lòng thử lại.';

  @override
  String get legalNotFound => 'Không tìm thấy văn bản này.';

  @override
  String get invoiceSectionTitle => 'Hóa đơn';

  @override
  String get invoiceSectionHint =>
      'Hóa đơn giá trị gia tăng của phiên tư vấn này. Bản PDF cũng đã được gửi tới email của bạn.';

  @override
  String invoiceNumber(String series, String number) {
    return 'Ký hiệu $series · Số $number';
  }

  @override
  String invoiceIssuedOn(String date) {
    return 'Ngày lập $date';
  }

  @override
  String get invoiceStatusIssued => 'Đã phát hành';

  @override
  String get invoiceStatusCancelled => 'Đã hủy';

  @override
  String get invoiceStatusReplaced => 'Đã bị thay thế';

  @override
  String get invoiceDownload => 'Lưu hoặc chia sẻ PDF';

  @override
  String get invoiceLoadError => 'Không tải được hóa đơn. Vui lòng thử lại.';

  @override
  String get guideTitle => 'Hướng dẫn sử dụng';

  @override
  String get guideMenuHint => 'Từng bước dùng LegalMateVN, có ảnh minh hoạ';

  @override
  String get guideSubtitle =>
      'Từng bước dùng LegalMateVN, kèm ảnh chụp màn hình. Ô đỏ có số là chỗ cần chạm.';

  @override
  String get guideForClients => 'Dành cho khách hàng';

  @override
  String get guideForLawyers => 'Dành cho luật sư';

  @override
  String get guideNext => 'Bài tiếp theo';

  @override
  String get guideNotFound => 'Không tìm thấy bài hướng dẫn này.';

  @override
  String get guideStillStuck => 'Vẫn chưa rõ? Hỏi Trợ lý AI trong ứng dụng.';

  @override
  String guideImageLabel(int step, String title) {
    return 'Ảnh chụp màn hình bước $step: $title';
  }

  @override
  String get authOr => 'hoặc';

  @override
  String get continueWithGoogle => 'Tiếp tục với Google';

  @override
  String get googleTermsPrefix => 'Tiếp tục với Google là bạn đồng ý với';

  @override
  String get googleSignInFailed =>
      'Đăng nhập bằng Google không thành công, vui lòng thử lại.';

  @override
  String get googleLawyerUsePassword =>
      'Tài khoản luật sư đăng nhập bằng email và mật khẩu.';

  @override
  String get googleSectionTitle => 'Đăng nhập bằng Google';

  @override
  String get googleLinked => 'Đã liên kết';

  @override
  String get googleNotLinked => 'Chưa liên kết';

  @override
  String get googleNotLinkedBody =>
      'Để liên kết, đăng xuất rồi bấm \"Tiếp tục với Google\" ở màn đăng nhập bằng tài khoản Google có cùng email này. Bạn sẽ cần nhập mật khẩu một lần để xác nhận.';

  @override
  String get googleUnlink => 'Huỷ liên kết Google';

  @override
  String get googleUnlinkConfirmBody =>
      'Sau khi huỷ, bạn chỉ đăng nhập được bằng email và mật khẩu. Muốn dùng lại Google, bấm \"Tiếp tục với Google\" ở màn đăng nhập và nhập mật khẩu để liên kết lại.';

  @override
  String get googleUnlinkConfirm => 'Huỷ liên kết';

  @override
  String get googleUnlinkNeedsPassword =>
      'Hãy đặt mật khẩu trước khi huỷ liên kết Google, nếu không bạn sẽ không đăng nhập được nữa.';

  @override
  String get setPassword => 'Đặt mật khẩu';

  @override
  String get setPasswordHint =>
      'Tài khoản đăng nhập bằng Google, chưa có mật khẩu';

  @override
  String setPasswordBody(String email) {
    return 'Chúng tôi sẽ gửi liên kết đặt mật khẩu tới $email. Đặt xong, bạn đăng nhập được bằng cả mật khẩu lẫn Google.';
  }

  @override
  String get setPasswordSend => 'Gửi email';

  @override
  String get deleteCodeLabel => 'Mã xác nhận gửi qua email';

  @override
  String get deleteCodeHint =>
      'Tài khoản đăng nhập bằng Google không có mật khẩu: bấm Gửi mã, rồi nhập mã 6 số trong email.';

  @override
  String deleteCodeSent(String email) {
    return 'Đã gửi mã tới $email. Mã có hiệu lực 10 phút.';
  }

  @override
  String get deleteSendCode => 'Gửi mã';

  @override
  String get deleteResendCode => 'Gửi lại';

  @override
  String get deleteCodeRequired => 'Vui lòng nhập mã xác nhận gồm 6 chữ số.';

  @override
  String get dialogClose => 'Đóng';

  @override
  String newLawyerFeeCardTitle(String percent) {
    return 'Ưu đãi thành viên mới: phí nền tảng chỉ $percent%';
  }

  @override
  String newLawyerFeeCardBody(String percent, String endsAt, String standard) {
    return 'Khách thuê bạn trước $endsAt được tính phí $percent%, kể cả khi phiên diễn ra sau. Sau thời điểm đó phí là $standard%.';
  }

  @override
  String newLawyerFeeDays(int n) {
    return '$n ngày';
  }

  @override
  String newLawyerFeeYouReceive(String amount, String keep) {
    return 'Bạn nhận được $amount ($keep)';
  }

  @override
  String newLawyerFeeYouReceivePromo(
    String amount,
    String keep,
    String endsAt,
    String after,
    String afterKeep,
  ) {
    return 'Bạn nhận được $amount ($keep) đến $endsAt, sau đó $after ($afterKeep)';
  }

  @override
  String newLawyerFeeLabel(String percent) {
    return 'phí $percent%';
  }

  @override
  String newLawyerFeePromoLabel(String percent) {
    return 'phí $percent% · ưu đãi thành viên mới';
  }

  @override
  String get voucherWalletTitle => 'Ví voucher';

  @override
  String get voucherWalletSubtitle =>
      'Voucher giảm giá khi thuê luật sư. Phần giảm do LegalMateVN chịu, luật sư vẫn nhận đủ. Chọn voucher ở bước xác nhận thuê.';

  @override
  String get voucherCodeLabel => 'Có mã voucher?';

  @override
  String get voucherCodeHint => 'Nhập mã, ví dụ LEGAL50K';

  @override
  String get voucherSaveCode => 'Lưu mã';

  @override
  String voucherAdded(String name) {
    return 'Đã thêm voucher “$name” vào ví.';
  }

  @override
  String get voucherAddError => 'Không thêm được voucher.';

  @override
  String get voucherTabAvailable => 'Dùng được';

  @override
  String get voucherTabUsed => 'Đã dùng';

  @override
  String get voucherTabExpired => 'Hết hạn';

  @override
  String get voucherEmptyAvailable =>
      'Bạn chưa có voucher nào dùng được. Có mã thì nhập ở trên.';

  @override
  String get voucherEmptyUsed => 'Bạn chưa dùng voucher nào.';

  @override
  String get voucherEmptyExpired => 'Không có voucher nào hết hạn.';

  @override
  String get voucherLoadError => 'Không tải được voucher.';

  @override
  String get voucherDiscountWord => 'Giảm';

  @override
  String voucherMaxDiscount(String amount) {
    return 'Giảm tối đa $amount';
  }

  @override
  String voucherMinPrice(String amount) {
    return 'Dịch vụ từ $amount';
  }

  @override
  String get voucherAppliesScheduled => 'Đặt lịch';

  @override
  String get voucherAppliesInstant => 'Tư vấn ngay';

  @override
  String get voucherFirstBooking => 'Lần thuê đầu tiên';

  @override
  String voucherExpiresAt(String date) {
    return 'Hạn dùng: $date';
  }

  @override
  String voucherStartsAt(String date) {
    return 'Dùng được từ $date';
  }

  @override
  String voucherUsedAt(String date) {
    return 'Đã dùng lúc $date';
  }

  @override
  String voucherExpiredAt(String date) {
    return 'Hết hạn lúc $date';
  }

  @override
  String get voucherSourceGranted => 'Quà tặng từ LegalMateVN';

  @override
  String voucherSourceCode(String code) {
    return 'Đã lưu bằng mã $code';
  }

  @override
  String get bookingVoucherTitle => 'Voucher';

  @override
  String get bookingVoucherNone => 'Không dùng voucher';

  @override
  String get bookingVoucherEmpty => 'Bạn chưa có voucher nào dùng được.';

  @override
  String get bookingVoucherLoadError =>
      'Không tải được voucher. Bạn vẫn thuê được, không kèm voucher.';

  @override
  String get bookingVoucherBest => 'Giảm nhiều nhất';

  @override
  String get bookingVoucherAdd => 'Thêm';

  @override
  String get bookingVoucherOver => 'Chương trình đã kết thúc hoặc hết lượt';

  @override
  String get bookingVoucherMode => 'Không áp dụng cho hình thức này';

  @override
  String get bookingVoucherFirstOnly => 'Chỉ cho lần thuê đầu tiên';

  @override
  String bookingVoucherMinPrice(String amount) {
    return 'Dịch vụ từ $amount mới dùng được';
  }

  @override
  String get bookingVoucherToPay => 'Cần thanh toán';

  @override
  String get voucherServicePrice => 'Giá dịch vụ';

  @override
  String get voucherDiscount => 'Giảm giá (voucher)';

  @override
  String voucherDiscountNamed(String name) {
    return 'Giảm giá (voucher $name)';
  }

  @override
  String feePromotionLabel(String percent, String name) {
    return 'phí $percent% · $name';
  }

  @override
  String feePromotionYouReceive(
    String amount,
    String keep,
    String name,
    String endsAt,
    String after,
    String afterKeep,
  ) {
    return 'Bạn nhận được $amount ($keep) theo chương trình “$name” đến $endsAt, sau đó $after ($afterKeep)';
  }

  @override
  String feePromotionYouReceiveLimited(
    String amount,
    String keep,
    String name,
    String endsAt,
    int remaining,
    String after,
    String afterKeep,
  ) {
    return 'Bạn nhận được $amount ($keep) theo chương trình “$name” đến $endsAt (còn $remaining phiên), sau đó $after ($afterKeep)';
  }

  @override
  String feePromotionCardTitle(String name, String percent) {
    return 'Chương trình “$name”: phí nền tảng chỉ $percent%';
  }

  @override
  String feePromotionCardBody(String percent, String endsAt, String standard) {
    return 'Khách thuê bạn trước $endsAt được tính phí $percent%, kể cả khi phiên diễn ra sau. Sau đó phí là $standard%.';
  }

  @override
  String feePromotionCardLimit(int max, int remaining) {
    return 'Áp dụng cho tối đa $max phiên của bạn, còn $remaining phiên.';
  }

  @override
  String get zzBlockHoangEnd => '';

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
  String reviewsSeeAll(int count) {
    return 'Xem tất cả đánh giá ($count)';
  }

  @override
  String reviewsCount(int count) {
    return '$count đánh giá';
  }

  @override
  String get reviewsPageTitle => 'Đánh giá';

  @override
  String reviewsSatisfied(int percent) {
    return '$percent% khách hài lòng (4–5 sao)';
  }

  @override
  String get reviewsFilterAll => 'Tất cả';

  @override
  String get reviewsFilterWithComment => 'Có nhận xét';

  @override
  String get reviewsFilterStars => 'Sao';

  @override
  String get reviewsStarsTitle => 'Lọc theo số sao';

  @override
  String reviewsStarOption(int count) {
    return '$count sao';
  }

  @override
  String get reviewsSortNewest => 'Mới nhất';

  @override
  String get reviewsSortHighest => 'Điểm cao';

  @override
  String get reviewsSortLowest => 'Điểm thấp';

  @override
  String get reviewsSearchHint => 'Tìm trong nhận xét của khách';

  @override
  String get reviewsNoMatchTitle => 'Không có đánh giá phù hợp';

  @override
  String get reviewsNoMatchBody => 'Thử bỏ bớt bộ lọc hoặc đổi từ khoá.';

  @override
  String reviewsService(String name) {
    return 'Dịch vụ: $name';
  }

  @override
  String get reviewsReadMore => 'Xem thêm';

  @override
  String get reviewsReadLess => 'Thu gọn';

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
  String get answering => 'Đang trả lời...';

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
  String get authHello => 'xin chào!';

  @override
  String get sessionEndedTitle => 'Bạn đã bị đăng xuất';

  @override
  String get sessionEndedSignIn => 'Đăng nhập lại';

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
  String get homeBannerAiTitle => 'Hỏi luật cùng AI\nTrích dẫn rõ ràng';

  @override
  String get homeBannerAiBody =>
      'Trợ lý AI trả lời 24/7, dẫn đúng điều luật để bạn tự kiểm chứng.';

  @override
  String get homeBannerLawyersTitle => 'Luật sư uy tín\nLuôn đồng hành';

  @override
  String get homeBannerLegalBody =>
      'Hỏi AI tra cứu luật hoặc chọn luật sư phù hợp để được tư vấn.';

  @override
  String get homeBannerLawyersBody =>
      'Luật sư đã xác minh, có đánh giá thật từ khách hàng.';

  @override
  String get homeBannerCallTitle => 'Tư vấn qua video\nRiêng tư, an toàn';

  @override
  String get homeBannerBookTitle => 'Đặt lịch hẹn\nChủ động thời gian';

  @override
  String get homeBannerBookBody =>
      'Chọn giờ trống của luật sư, nhận nhắc lịch và xác nhận ngay trong app.';

  @override
  String get homeBannerCallBody =>
      'Đặt lịch, nhắn tin và gọi video ngay trong ứng dụng, thanh toán qua ví.';

  @override
  String get homeBannerFindLawyer => 'Tìm luật sư';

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

  @override
  String get attach => 'Đính kèm';

  @override
  String get attachFile => 'Đính kèm tệp';

  @override
  String get attachFileHint => 'PDF, Word (.docx), TXT, tối đa 10 MB';

  @override
  String get attachImage => 'Đính kèm hình ảnh';

  @override
  String get attachImageHint => 'JPG, PNG, WEBP, GIF, tối đa 10 MB';

  @override
  String get takePhoto => 'Chụp ảnh';

  @override
  String attachmentLimitHit(int max) {
    return 'Chỉ được đính kèm tối đa $max tệp mỗi tin nhắn.';
  }

  @override
  String get attachmentOpenError => 'Không mở được tệp đính kèm này.';

  @override
  String get attachmentPickError =>
      'Không lấy được tệp. Hãy cấp quyền truy cập rồi thử lại.';

  @override
  String get attachmentReady => 'Đã sẵn sàng';

  @override
  String get attachmentUploadError => 'Không tải được tệp lên';

  @override
  String get attachmentUploading => 'Đang tải lên...';

  @override
  String get removeAttachment => 'Bỏ đính kèm';

  @override
  String get chatTitle => 'Tên cuộc trò chuyện';

  @override
  String get copy => 'Sao chép';

  @override
  String get exportDownload => 'Lưu / chia sẻ file Word';

  @override
  String get exportView => 'Xem file Word';

  @override
  String get exportError => 'Không tạo được file Word. Vui lòng thử lại.';

  @override
  String get exportExcel => 'Lưu / chia sẻ file Excel';

  @override
  String get exportExcelError => 'Không tạo được file Excel. Vui lòng thử lại.';

  @override
  String get moreOptions => 'Tuỳ chọn khác';

  @override
  String get feedbackGood => 'Câu trả lời tốt';

  @override
  String get feedbackBad => 'Câu trả lời chưa tốt';

  @override
  String get feedbackReasonTitle => 'Câu trả lời chưa tốt ở đâu?';

  @override
  String get feedbackReasonDescription =>
      'Không bắt buộc. Góp ý giúp trợ lý trả lời tốt hơn.';

  @override
  String get feedbackReasonWrong => 'Sai thông tin';

  @override
  String get feedbackReasonOutdated => 'Luật đã cũ';

  @override
  String get feedbackReasonIncomplete => 'Thiếu ý';

  @override
  String get feedbackReasonOffTopic => 'Không đúng câu hỏi';

  @override
  String get feedbackReasonHardToRead => 'Khó hiểu';

  @override
  String get feedbackReasonOther => 'Khác';

  @override
  String get feedbackReasonPlaceholder => 'Thêm chi tiết (tuỳ chọn)';

  @override
  String get feedbackSkip => 'Bỏ qua';

  @override
  String get feedbackSend => 'Gửi';

  @override
  String get feedbackError => 'Không lưu được đánh giá. Vui lòng thử lại.';

  @override
  String get noChatResults => 'Không tìm thấy cuộc trò chuyện nào.';

  @override
  String get openSourceDocument => 'Mở văn bản gốc';

  @override
  String get webSource => 'Nguồn web';

  @override
  String get openWebSource => 'Mở trang gốc';

  @override
  String get webSourceNote =>
      'Thông tin này được tìm trên web, không phải từ cơ sở dữ liệu văn bản luật của LegalMateVN. Hãy kiểm tra lại hiệu lực văn bản trước khi áp dụng.';

  @override
  String get sourceDocument => 'Văn bản nguồn';

  @override
  String get pin => 'Ghim';

  @override
  String get unpin => 'Bỏ ghim';

  @override
  String get rename => 'Đổi tên';

  @override
  String get save => 'Lưu';

  @override
  String get searchChats => 'Tìm cuộc trò chuyện...';

  @override
  String get sessionsHint =>
      'Nhấn giữ rồi kéo để sắp xếp. Bấm ⋯ để đổi tên, ghim hoặc xoá.';

  @override
  String get thinkingLevel => 'Mức độ suy nghĩ';

  @override
  String get thinkingLevelMostUsed => 'Được nhiều người tin dùng';

  @override
  String get voiceStart => 'Nhập bằng giọng nói';

  @override
  String get voiceStop => 'Dừng ghi âm';

  @override
  String get voiceListening => 'Đang nghe...';

  @override
  String get voiceUnavailable =>
      'Điện thoại này chưa hỗ trợ nhận dạng giọng nói.';

  @override
  String get voicePermissionDenied =>
      'Không có quyền dùng micro. Hãy cấp quyền micro cho LegalMateVN rồi thử lại.';

  @override
  String get voiceError => 'Không nhận diện được giọng nói. Vui lòng thử lại.';

  @override
  String get accountInfo => 'Thông tin tài khoản';

  @override
  String get accountStatus => 'Trạng thái';

  @override
  String get accountCreatedAt => 'Ngày tạo tài khoản';

  @override
  String get statusActive => 'Đang hoạt động';

  @override
  String get statusLocked => 'Đã khoá';

  @override
  String get appearance => 'Giao diện';

  @override
  String get language => 'Ngôn ngữ';

  @override
  String get followPhone => 'Theo máy';

  @override
  String get themeLight => 'Sáng';

  @override
  String get themeDark => 'Tối';

  @override
  String get avatarHint => 'JPEG, PNG hoặc WEBP, tối đa 3 MB';

  @override
  String get avatarInvalidType => 'Chỉ chấp nhận ảnh JPEG, PNG, hoặc WEBP.';

  @override
  String get avatarTooLarge => 'Ảnh đại diện tối đa 3MB.';

  @override
  String get changeAvatar => 'Đổi ảnh đại diện';

  @override
  String get viewPhoto => 'Xem ảnh';

  @override
  String get removeAvatar => 'Xoá ảnh đại diện';

  @override
  String get chooseFromGallery => 'Chọn từ thư viện ảnh';

  @override
  String get saveChanges => 'Lưu thay đổi';

  @override
  String get profileSaved => 'Cập nhật thông tin thành công.';

  @override
  String get changePasswordHeading => 'Thiết lập mật khẩu mới';

  @override
  String get changePasswordHint =>
      'Sau khi đổi, các thiết bị khác sẽ bị đăng xuất.';

  @override
  String get currentPassword => 'Mật khẩu hiện tại';

  @override
  String get newPassword => 'Mật khẩu mới';

  @override
  String get passwordChanged => 'Đổi mật khẩu thành công.';

  @override
  String get done => 'Hoàn thành';

  @override
  String get deleteAccount => 'Xoá tài khoản';

  @override
  String get deleteAccountHeading => 'Bạn muốn xoá tài khoản?';

  @override
  String deleteAccountWarning(int days) {
    return 'Tài khoản sẽ bị khoá ngay và bị xoá vĩnh viễn sau $days ngày, kèm toàn bộ lịch sử trò chuyện và hồ sơ luật sư (nếu có). Trong thời gian đó, chỉ quản trị viên mới khôi phục được.';
  }

  @override
  String get deleteAccountConfirmTitle => 'Bạn chắc chắn muốn xoá tài khoản?';

  @override
  String get deleteAccountConfirmBody =>
      'Bạn sẽ bị đăng xuất ngay sau khi xoá.';

  @override
  String get deleteAccountError => 'Không thể xoá tài khoản.';

  @override
  String get deleteReasonLabel => 'Vì sao bạn muốn xoá tài khoản?';

  @override
  String get deleteReasonRequired => 'Vui lòng chọn lý do xoá tài khoản.';

  @override
  String get deleteNoteLabel => 'Lý do khác';

  @override
  String get deleteNotePlaceholder => 'Cho chúng tôi biết lý do của bạn...';

  @override
  String get deleteNoteRequired => 'Vui lòng ghi rõ lý do khác.';

  @override
  String get deletePasswordHint => 'Nhập mật khẩu để xác nhận';

  @override
  String get reasonNoLongerNeeded => 'Không còn nhu cầu sử dụng';

  @override
  String get reasonFoundAlternative => 'Đã dùng dịch vụ khác';

  @override
  String get reasonPoorExperience => 'Trải nghiệm chưa tốt';

  @override
  String get reasonPrivacyConcern => 'Lo ngại về quyền riêng tư';

  @override
  String get reasonOther => 'Lý do khác';

  @override
  String get blockerWalletBalance => 'Ví vẫn còn tiền.';

  @override
  String get blockerPendingWithdrawal => 'Còn lệnh rút tiền đang chờ duyệt.';

  @override
  String get blockerActiveConsultation => 'Còn phiên tư vấn chưa kết thúc.';

  @override
  String get markAllRead => 'Đánh dấu đã đọc';

  @override
  String get notificationsEmpty => 'Chưa có thông báo nào';

  @override
  String get settingsHint => 'Ngôn ngữ, giao diện sáng/tối';

  @override
  String get walletTitle => 'Ví của tôi';

  @override
  String get walletTopupTitle => 'Nạp tiền';

  @override
  String get topupResultTitle => 'Kết quả nạp tiền';

  @override
  String get withdrawTitle => 'Rút tiền';

  @override
  String get bankAccountsTitle => 'Tài khoản ngân hàng';

  @override
  String get callTitle => 'Cuộc gọi';

  @override
  String get walletAvailable => 'Số dư khả dụng';

  @override
  String get walletAvailableHint =>
      'Dùng để thanh toán phiên tư vấn và rút về tài khoản ngân hàng.';

  @override
  String get walletPending => 'Đang chờ đối soát';

  @override
  String get walletPendingHint =>
      'Thu nhập từ phiên tư vấn đã hoàn thành, chuyển sang số dư khả dụng khi hết thời gian khiếu nại.';

  @override
  String get walletPendingBadge => 'Đang chờ';

  @override
  String get walletHistoryTitle => 'Lịch sử giao dịch';

  @override
  String get walletEmpty => 'Chưa có giao dịch nào';

  @override
  String get walletLoadError => 'Không thể tải thông tin ví.';

  @override
  String walletBalanceAfter(String amount) {
    return 'Số dư: $amount';
  }

  @override
  String walletPendingAfter(String amount) {
    return 'Đang chờ: $amount';
  }

  @override
  String get walletTypeTopup => 'Nạp tiền';

  @override
  String get walletTypeConsultationHold => 'Thanh toán phiên tư vấn';

  @override
  String get walletTypeConsultationRefund => 'Hoàn tiền phiên tư vấn';

  @override
  String get walletTypeConsultationRelease => 'Thu nhập phiên tư vấn';

  @override
  String get walletTypePlatformFee => 'Phí nền tảng';

  @override
  String get walletTypeEarningSettle => 'Thu nhập được đối soát';

  @override
  String get walletTypeWithdrawalHold => 'Yêu cầu rút tiền';

  @override
  String get walletTypeWithdrawalRefund => 'Hoàn tiền yêu cầu rút';

  @override
  String get walletTypeWithdrawalPayout => 'Đã chuyển khoản rút tiền';

  @override
  String get walletTypeAccountDeletionRefund => 'Hoàn số dư khi xoá tài khoản';

  @override
  String get walletTypeAdjustment => 'Điều chỉnh bởi quản trị viên';

  @override
  String get walletTypeOther => 'Giao dịch khác';

  @override
  String get walletTopupCta => 'Nạp tiền';

  @override
  String get walletWithdrawCta => 'Rút tiền';

  @override
  String get topupHeading => 'Nạp tiền vào ví';

  @override
  String get topupSubtitle =>
      'Chọn cách thanh toán và số tiền; tiền vào ví ngay khi thanh toán thành công.';

  @override
  String get topupMethodLabel => 'Phương thức';

  @override
  String get topupProviderPayos => 'Chuyển khoản ngân hàng (PayOS)';

  @override
  String get topupProviderMomo => 'MoMo';

  @override
  String get topupPayosHint => 'Quét mã VietQR bằng ứng dụng ngân hàng bất kỳ.';

  @override
  String get topupMomoHint => 'Ví MoMo, thẻ ATM nội địa hoặc Visa/Master.';

  @override
  String get topupProviderOff => 'Chưa được cấu hình trên hệ thống.';

  @override
  String get topupSandboxBadge => 'Thử nghiệm';

  @override
  String get topupSandboxHint =>
      'Môi trường thử nghiệm của MoMo, không trừ tiền thật. Chọn “Thanh toán bằng thẻ ATM” và dùng thẻ test: số thẻ 9704 0000 0000 0018, tên NGUYEN VAN A, ngày phát hành 03/07 (gõ liền 0307), mã OTP: OTP.';

  @override
  String get topupAmountLabel => 'Số tiền';

  @override
  String topupAmountRange(String min, String max) {
    return 'Từ $min đến $max.';
  }

  @override
  String get topupSubmit => 'Tiếp tục thanh toán';

  @override
  String get topupCreateError => 'Không tạo được giao dịch, vui lòng thử lại.';

  @override
  String get topupLoadError => 'Không tải được thông tin nạp tiền.';

  @override
  String get topupRecentTitle => 'Lệnh nạp gần đây';

  @override
  String get topupStatusPending => 'Đang chờ thanh toán';

  @override
  String get topupStatusPaid => 'Thành công';

  @override
  String get topupStatusCancelled => 'Đã huỷ';

  @override
  String get topupStatusExpired => 'Hết hạn';

  @override
  String get topupStatusFailed => 'Không thành công';

  @override
  String get topupPaidTitle => 'Nạp tiền thành công';

  @override
  String get topupPaidHint =>
      'Số tiền đã được cộng vào số dư khả dụng của bạn.';

  @override
  String get topupPendingTitle => 'Đang xác nhận thanh toán';

  @override
  String get topupPendingHint => 'Vui lòng chờ trong giây lát.';

  @override
  String get topupPendingSlowHint =>
      'Chưa nhận được xác nhận. Nếu bạn đã thanh toán, ví sẽ tự được cộng khi cổng thanh toán xác nhận.';

  @override
  String get topupReopenCheckout => 'Mở lại trang thanh toán';

  @override
  String get topupCancelOrder => 'Huỷ lệnh nạp';

  @override
  String get topupKeepOrder => 'Không huỷ';

  @override
  String get topupCancelDialogTitle => 'Huỷ lệnh nạp tiền này?';

  @override
  String get topupCancelDialogDesc =>
      'Lệnh sẽ được đánh dấu đã huỷ. Nếu bạn đã thanh toán xong trên trang của cổng thanh toán, tiền vẫn được cộng vào ví.';

  @override
  String get topupCancelError => 'Không huỷ được lệnh nạp, vui lòng thử lại.';

  @override
  String topupPendingBanner(String amount, String provider) {
    return 'Bạn có một lệnh nạp $amount qua $provider chưa thanh toán xong.';
  }

  @override
  String get topupAttemptFailedTitle => 'Thanh toán chưa thành công';

  @override
  String get topupAttemptFailedHint =>
      'Cổng thanh toán đã từ chối lần thanh toán này nên ví chưa bị thay đổi. Bạn có thể thử lại với thẻ hoặc tài khoản khác trên cùng trang thanh toán.';

  @override
  String get topupRefresh => 'Kiểm tra lại';

  @override
  String get topupCancelledTitle => 'Giao dịch đã bị huỷ';

  @override
  String get topupExpiredTitle => 'Giao dịch đã hết hạn';

  @override
  String get topupFailedTitle => 'Thanh toán không thành công';

  @override
  String get topupNotChargedHint =>
      'Ví của bạn không thay đổi. Nếu tài khoản đã bị trừ tiền, hãy liên hệ hỗ trợ kèm mã lệnh bên dưới.';

  @override
  String get topupTryAgain => 'Nạp lại';

  @override
  String get topupOrderCode => 'Mã lệnh';

  @override
  String get topupCreatedAt => 'Thời gian tạo';

  @override
  String get topupLawyerOnly =>
      'Ví luật sư nhận tiền từ thu nhập phiên tư vấn, không nạp tiền.';

  @override
  String get withdrawSubtitle =>
      'Tiền được chuyển về tài khoản ngân hàng của bạn sau khi quản trị viên duyệt.';

  @override
  String get withdrawAvailable => 'Có thể rút';

  @override
  String get withdrawRemainingToday => 'Còn lại hôm nay';

  @override
  String get withdrawAmountLabel => 'Số tiền rút';

  @override
  String withdrawLimitsHint(String min, String daily) {
    return 'Tối thiểu $min mỗi lệnh, tối đa $daily mỗi ngày. Không mất phí.';
  }

  @override
  String withdrawAmountMin(String min) {
    return 'Số tiền tối thiểu là $min.';
  }

  @override
  String withdrawAmountMax(String max) {
    return 'Bạn chỉ có thể rút tối đa $max lúc này.';
  }

  @override
  String get withdrawSubmit => 'Gửi yêu cầu rút tiền';

  @override
  String withdrawCreated(String amount) {
    return 'Đã gửi yêu cầu rút $amount. Tiền được giữ lại cho tới khi quản trị viên xử lý.';
  }

  @override
  String get withdrawHistoryTitle => 'Lệnh rút tiền của tôi';

  @override
  String get withdrawEmpty => 'Bạn chưa có lệnh rút tiền nào.';

  @override
  String get withdrawCancelButton => 'Huỷ lệnh';

  @override
  String get withdrawCancelTitle => 'Huỷ lệnh rút tiền này?';

  @override
  String get withdrawCancelDesc =>
      'Số tiền được hoàn lại vào số dư khả dụng ngay.';

  @override
  String get withdrawKeep => 'Không huỷ';

  @override
  String get withdrawStatusPending => 'Chờ duyệt';

  @override
  String get withdrawStatusProcessing => 'Đang chi';

  @override
  String get withdrawStatusPaid => 'Đã chuyển';

  @override
  String get withdrawStatusRejected => 'Bị từ chối';

  @override
  String get withdrawStatusCancelled => 'Đã huỷ';

  @override
  String get withdrawLoadError => 'Không tải được thông tin rút tiền.';

  @override
  String get withdrawCreateError => 'Không gửi được yêu cầu rút tiền.';

  @override
  String get withdrawCodeTitle => 'Xác nhận rút tiền';

  @override
  String withdrawCodeSummary(String amount, String account) {
    return 'Rút $amount về $account.';
  }

  @override
  String withdrawCodeSentTo(String email, String time) {
    return 'Mã xác nhận 6 chữ số đã được gửi tới $email, có hiệu lực tới $time.';
  }

  @override
  String get withdrawCodeLabel => 'Mã xác nhận';

  @override
  String get withdrawCodeConfirm => 'Xác nhận rút tiền';

  @override
  String get withdrawCodeResend => 'Gửi lại mã';

  @override
  String withdrawCodeResendIn(int seconds) {
    return 'Gửi lại mã sau $seconds giây';
  }

  @override
  String get withdrawCodeSendError => 'Không gửi được mã xác nhận.';

  @override
  String get withdrawCancelError => 'Không huỷ được lệnh rút tiền.';

  @override
  String get withdrawToAccount => 'Tài khoản nhận tiền';

  @override
  String get withdrawChooseAccount => 'Chọn tài khoản nhận tiền';

  @override
  String get withdrawChangeAccount => 'Đổi';

  @override
  String get withdrawManageAccounts => 'Quản lý tài khoản ngân hàng';

  @override
  String get withdrawBankAdd => 'Thêm tài khoản';

  @override
  String get withdrawBankAddTitle => 'Thêm tài khoản ngân hàng';

  @override
  String get withdrawBankEditTitle => 'Sửa tài khoản ngân hàng';

  @override
  String get withdrawBankNameHint =>
      'Tên chủ tài khoản phải trùng với tên ngân hàng đang lưu, nếu không giao dịch sẽ bị trả lại.';

  @override
  String get withdrawBankLabel => 'Ngân hàng';

  @override
  String get withdrawBankPlaceholder => 'Chọn ngân hàng';

  @override
  String get withdrawBankNumberLabel => 'Số tài khoản';

  @override
  String get withdrawBankHolderLabel => 'Tên chủ tài khoản';

  @override
  String get withdrawBankSave => 'Lưu tài khoản';

  @override
  String get withdrawBankSaved => 'Đã lưu tài khoản ngân hàng.';

  @override
  String get withdrawBankDefault => 'Mặc định';

  @override
  String get withdrawBankMakeDefault => 'Đặt làm mặc định';

  @override
  String get withdrawBankEdit => 'Sửa';

  @override
  String get withdrawBankRemove => 'Xoá tài khoản';

  @override
  String get withdrawBankRemoveTitle => 'Xoá tài khoản này?';

  @override
  String get withdrawBankRemoveDesc =>
      'Các lệnh rút đã gửi vẫn giữ thông tin cũ.';

  @override
  String get withdrawBankEmpty =>
      'Chưa có tài khoản ngân hàng nào. Thêm một tài khoản để rút tiền.';

  @override
  String get withdrawBankSaveError => 'Không lưu được tài khoản ngân hàng.';

  @override
  String get withdrawBankRemoveError => 'Không xoá được tài khoản ngân hàng.';

  @override
  String get withdrawBankRequired => 'Vui lòng chọn ngân hàng.';

  @override
  String get withdrawBankNumberInvalid => 'Số tài khoản gồm 6 đến 32 chữ số.';

  @override
  String get withdrawBankHolderRequired => 'Vui lòng nhập tên chủ tài khoản.';

  @override
  String get chatSearchPeople => 'Tìm người nhắn...';

  @override
  String get chatInboxEmpty =>
      'Chưa có cuộc trò chuyện nào. Tin nhắn mở khi bạn có phiên tư vấn.';

  @override
  String get chatNoSearchResults => 'Không tìm thấy cuộc trò chuyện nào.';

  @override
  String get chatLoadError => 'Không tải được cuộc trò chuyện.';

  @override
  String get chatNoMessagesYet => 'Chưa có tin nhắn';

  @override
  String chatYouSaid(String text) {
    return 'Bạn: $text';
  }

  @override
  String get chatJustNow => 'vừa xong';

  @override
  String chatMinutesAgo(int count) {
    return '$count phút';
  }

  @override
  String chatHoursAgo(int count) {
    return '$count giờ';
  }

  @override
  String chatDaysAgo(int count) {
    return '$count ngày';
  }

  @override
  String get chatDeletedAccount => 'Tài khoản đã xoá';

  @override
  String get chatEmpty => 'Chưa có tin nhắn nào. Hãy mở lời nhé.';

  @override
  String get chatPlaceholder => 'Nhập tin nhắn…';

  @override
  String get chatSendError => 'Không gửi được tin nhắn. Vui lòng thử lại.';

  @override
  String get chatNoActiveConsultation => 'Không có phiên nào đang diễn ra';

  @override
  String chatNotStartedYet(String service) {
    return '$service · chưa tới giờ, bạn gửi trước được';
  }

  @override
  String chatBlockedNoConsultation(int minutes) {
    return 'Chỉ nhắn tin được khi buổi tư vấn đang diễn ra. Phòng mở trước giờ hẹn $minutes phút.';
  }

  @override
  String get chatBlockedConsultationEnded =>
      'Buổi tư vấn đã kết thúc, phòng tư vấn đã đóng. Luật sư sẽ gửi kết quả tư vấn cho bạn.';

  @override
  String get chatBlockedConsultationEndedLawyer =>
      'Buổi tư vấn đã kết thúc, phòng tư vấn đã đóng. Hãy gửi kết quả tư vấn để hoàn thành phiên.';

  @override
  String get chatSendOutcome => 'Gửi kết quả tư vấn';

  @override
  String chatRoomClosingIn(String time) {
    return 'Đã hết giờ tư vấn. Phòng sẽ đóng sau $time, sau đó không nhắn tin hay gọi được nữa.';
  }

  @override
  String get chatBlockedDeleted => 'Bạn không thể nhắn cho tài khoản này nữa.';

  @override
  String get chatBlockedInactive => 'Tài khoản tạm thời không hoạt động.';

  @override
  String get chatFileTooLarge => 'Mỗi tệp tối đa 10 MB.';

  @override
  String chatTooManyFiles(int max) {
    return 'Mỗi tin nhắn chỉ gửi tối đa $max tệp.';
  }

  @override
  String get chatFileUnsupported => 'Chỉ gửi được PDF và ảnh JPG, PNG, WEBP.';

  @override
  String get chatAttachDocumentHint => 'PDF, tối đa 10 MB';

  @override
  String get chatFileOpenError => 'Không mở được tệp này.';

  @override
  String get chatDetails => 'Thông tin cuộc trò chuyện';

  @override
  String get chatDetailsConsultation => 'Phiên tư vấn';

  @override
  String chatDetailsFiles(int count) {
    return 'File đã gửi ($count)';
  }

  @override
  String get chatDetailsNoFiles => 'Chưa có file nào trong đoạn chat này.';

  @override
  String chatDetailsLinks(int count) {
    return 'Liên kết ($count)';
  }

  @override
  String get chatDetailsNoLinks => 'Chưa có liên kết nào được gửi.';

  @override
  String get chatDetailsNoConsultation =>
      'Hiện không có phiên tư vấn nào đang diễn ra giữa hai bên.';

  @override
  String get chatOpenConsultation => 'Mở phiên tư vấn';

  @override
  String get callStart => 'Gọi thoại';

  @override
  String get callStartVideo => 'Gọi video';

  @override
  String get callCalling => 'Đang gọi…';

  @override
  String callIncoming(String name) {
    return '$name đang gọi cho bạn';
  }

  @override
  String get callAnswer => 'Trả lời';

  @override
  String get callDecline => 'Từ chối';

  @override
  String get callHangUp => 'Kết thúc';

  @override
  String get callInCall => 'Đang trong cuộc gọi';

  @override
  String get callConnecting => 'Đang kết nối…';

  @override
  String get callMute => 'Tắt micro';

  @override
  String get callUnmute => 'Mở micro';

  @override
  String get callCameraOn => 'Bật camera';

  @override
  String get callCameraOff => 'Tắt camera';

  @override
  String get callSpeakerOn => 'Bật loa ngoài';

  @override
  String get callSpeakerOff => 'Tắt loa ngoài';

  @override
  String get callSwitchCamera => 'Đổi camera';

  @override
  String get callCameraDenied =>
      'Không truy cập được camera. Hãy cho LegalMateVN dùng camera trong Cài đặt của máy rồi thử lại.';

  @override
  String get callMicDenied =>
      'Không truy cập được micro. Hãy cho LegalMateVN dùng micro trong Cài đặt của máy rồi gọi lại.';

  @override
  String get callFailed => 'Không kết nối được cuộc gọi. Hãy thử lại.';

  @override
  String get callUnavailable => 'Tính năng gọi điện chưa được bật';

  @override
  String get callNotInProgress => 'Chỉ gọi được khi buổi tư vấn đang diễn ra.';

  @override
  String get callEnded => 'Cuộc gọi đã kết thúc.';

  @override
  String get callEndedRoomClosed =>
      'Buổi tư vấn đã kết thúc nên cuộc gọi đã dừng.';

  @override
  String get callBack => 'Quay lại';

  @override
  String get callJoin => 'Vào cuộc gọi';

  @override
  String get callLater => 'Để sau';

  @override
  String get callRetry => 'Thử lại';

  @override
  String get callChat => 'Tin nhắn';

  @override
  String get callOutputEarpiece => 'Loa trong';

  @override
  String get callOutputSpeaker => 'Loa ngoài';

  @override
  String get callOutputHeadset => 'Tai nghe';

  @override
  String get callOutputBluetooth => 'Bluetooth';

  @override
  String get callNoOtherOutput =>
      'Chưa kết nối tai nghe hay loa Bluetooth nào. Gọi video luôn phát ra loa ngoài.';

  @override
  String callPartyJoined(String name) {
    return '$name đã vào cuộc gọi';
  }

  @override
  String callPartyLeft(String name) {
    return '$name đã rời cuộc gọi';
  }

  @override
  String callPartyMuted(String name) {
    return '$name đã tắt micro';
  }

  @override
  String get callLinkWeak => 'Kết nối yếu';

  @override
  String get callLinkReconnecting => 'Đang kết nối lại…';

  @override
  String callTimeLeft(String time) {
    return 'Buổi tư vấn còn $time';
  }

  @override
  String callRoomClosingIn(String time) {
    return 'Hết giờ · cuộc gọi kết thúc sau $time';
  }

  @override
  String get callOpenSettings => 'Mở Cài đặt';

  @override
  String get callYou => 'Bạn';

  @override
  String get callMinimize => 'Thu nhỏ';

  @override
  String get chatCallOutgoing => 'Cuộc gọi đi';

  @override
  String get chatCallIncoming => 'Cuộc gọi đến';

  @override
  String get chatCallMissed => 'Cuộc gọi nhỡ';

  @override
  String get chatCallNoAnswer => 'Không có người trả lời';

  @override
  String get chatCallDeclined => 'Cuộc gọi bị từ chối';

  @override
  String get chatCallDeclinedByYou => 'Bạn đã từ chối cuộc gọi';

  @override
  String callDurationMinutesSeconds(int minutes, int seconds) {
    return '$minutes phút $seconds giây';
  }

  @override
  String callDurationMinutes(int minutes) {
    return '$minutes phút';
  }

  @override
  String callDurationSeconds(int seconds) {
    return '$seconds giây';
  }

  @override
  String get pushChannelGeneral => 'Thông báo chung';

  @override
  String get pushChannelMessages => 'Tin nhắn';

  @override
  String get pushChannelUrgent => 'Yêu cầu tư vấn ngay';

  @override
  String get pushChannelCalls => 'Cuộc gọi đến';

  @override
  String get resetPasswordTitle => 'Đặt lại mật khẩu';

  @override
  String get resetPasswordHeading => 'Tạo mật khẩu mới';

  @override
  String get resetPasswordSubtitle =>
      'Nhập mật khẩu mới cho tài khoản của bạn.';

  @override
  String get resetPasswordSubmit => 'Đặt lại mật khẩu';

  @override
  String get resetPasswordInvalidLink =>
      'Liên kết đặt lại mật khẩu không hợp lệ. Vui lòng yêu cầu lại từ trang quên mật khẩu.';

  @override
  String get resetPasswordFailed =>
      'Không thể đặt lại mật khẩu. Vui lòng thử lại sau.';

  @override
  String get resetPasswordDone =>
      'Đặt lại mật khẩu thành công. Đang chuyển đến trang đăng nhập...';

  @override
  String get emailConfirmedNotice =>
      'Email đã được xác nhận. Mời bạn đăng nhập.';

  @override
  String get callBlockedNotACallService =>
      'Gói tư vấn này chỉ có nhắn tin, không bao gồm gọi điện.';

  @override
  String get chatReply => 'Trả lời';

  @override
  String chatReplyingTo(String name) {
    return 'Đang trả lời $name';
  }

  @override
  String get chatReplyingToSelf => 'Đang trả lời chính bạn';

  @override
  String get chatCancelReply => 'Huỷ trả lời';

  @override
  String get chatQuoteYou => 'Bạn';

  @override
  String get chatQuoteAttachment => 'Tệp đính kèm';

  @override
  String get chatQuoteVoice => 'Tin nhắn thoại';

  @override
  String get chatCopy => 'Sao chép';

  @override
  String get chatCopied => 'Đã sao chép';

  @override
  String get chatRecall => 'Thu hồi';

  @override
  String get chatRecallConfirm =>
      'Thu hồi tin nhắn này? Cả hai bên sẽ chỉ còn thấy \"Tin nhắn đã được thu hồi\".';

  @override
  String get chatRecalled => 'Tin nhắn đã được thu hồi';

  @override
  String get chatActionFailed => 'Không thực hiện được. Vui lòng thử lại.';

  @override
  String get chatSeen => 'Đã xem';

  @override
  String get chatSent => 'Đã gửi';

  @override
  String get chatToday => 'Hôm nay';

  @override
  String get chatYesterday => 'Hôm qua';

  @override
  String get chatEmoji => 'Biểu tượng cảm xúc';

  @override
  String get chatRecordVoice => 'Ghi âm tin nhắn thoại';

  @override
  String get chatVoiceRecording => 'Đang ghi âm';

  @override
  String get chatVoiceCancel => 'Huỷ ghi âm';

  @override
  String get chatVoiceSend => 'Gửi tin nhắn thoại';

  @override
  String get chatVoicePlay => 'Phát';

  @override
  String get chatVoicePause => 'Tạm dừng';

  @override
  String get chatVoiceDenied =>
      'Không có quyền dùng micro. Hãy cấp quyền micro cho ứng dụng rồi thử lại.';

  @override
  String get chatVoiceFailed => 'Không ghi âm được. Vui lòng thử lại.';

  @override
  String get chatVoiceOptions => 'Tin nhắn giọng nói';

  @override
  String get chatVoiceModeRecording => 'Gửi bản ghi âm';

  @override
  String get chatVoiceModeText => 'Gửi dạng văn bản';

  @override
  String get chatVoiceTapToRecord => 'Bấm để ghi âm';

  @override
  String get chatVoiceTapToSpeak => 'Bấm rồi nói để chuyển thành văn bản';

  @override
  String get chatVoiceTapToStop => 'Bấm để dừng';

  @override
  String withdrawRequestCode(String code) {
    return 'Mã lệnh $code';
  }

  @override
  String get zzBlockHungEnd => '';
}
