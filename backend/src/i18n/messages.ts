import { getCurrentLocale, Locale } from './locale-context';

const vi = {
  // common — nhãn HTTP chung, dùng làm fallback khi controller/service không
  // đưa message nghiệp vụ cụ thể.
  'common.ok': 'Thao tác thành công',
  'common.created': 'Tạo mới thành công',
  'common.badRequest': 'Yêu cầu không hợp lệ',
  'common.unauthorized': 'Chưa xác thực',
  'common.forbidden': 'Không có quyền truy cập',
  'common.notFound': 'Không tìm thấy tài nguyên',
  'common.conflict': 'Tài nguyên đã tồn tại',
  'common.tooManyRequests':
    'Bạn đã thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.',
  'common.internalServerError': 'Đã xảy ra lỗi hệ thống',
  'common.actionForbidden': 'Bạn không có quyền thực hiện hành động này!',
  'common.payloadTooLarge': 'File tải lên vượt quá dung lượng cho phép',

  // auth
  'auth.invalidCredentials': 'Tài khoản hoặc mật khẩu không chính xác',
  'auth.accountLocked': 'Tài khoản của bạn đã bị khóa',
  'auth.accountDeleted':
    'Tài khoản này đã bị xoá. Vui lòng liên hệ quản trị viên nếu bạn muốn khôi phục',
  'auth.resetLinkInvalid':
    'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
  'auth.forgotPasswordCooldown':
    'Bạn vừa yêu cầu đặt lại mật khẩu, vui lòng thử lại sau ít phút',
  'auth.forgotPasswordSuccess':
    'Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu',
  'auth.resetPasswordSuccess': 'Đặt lại mật khẩu thành công',
  'auth.useLawyerPortal':
    'Đây là tài khoản luật sư, vui lòng đăng nhập ở trang dành cho luật sư',
  'auth.useUserPortal':
    'Đây là tài khoản khách hàng, vui lòng đăng nhập ở trang đăng nhập dành cho khách hàng',
  'auth.useAdminPortal':
    'Đây là tài khoản quản trị, vui lòng đăng nhập ở trang quản trị',
  'auth.notAdmin': 'Tài khoản này không có quyền quản trị',
  'auth.registerCheckEmail':
    'Đăng ký thành công. Hãy mở email chúng tôi vừa gửi để xác nhận tài khoản',
  'auth.termsRequired':
    'Bạn cần đồng ý với Điều khoản sử dụng và Chính sách bảo mật để đăng ký',
  'auth.emailNotVerified':
    'Email này chưa được xác nhận. Hãy mở liên kết trong email chúng tôi đã gửi khi bạn đăng ký',
  'auth.verificationEmailSent':
    'Nếu email này đang chờ xác nhận, chúng tôi đã gửi lại liên kết. Hãy kiểm tra hộp thư, cả mục Spam',
  'auth.verificationEmailCooldown':
    'Bạn vừa yêu cầu gửi lại email xác nhận, vui lòng thử lại sau ít phút',
  'auth.identityUnavailable':
    'Hệ thống đăng nhập đang tạm gián đoạn, vui lòng thử lại sau ít phút',
  'auth.sessionExpired': 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
  'auth.signedInElsewhere':
    'Tài khoản vừa đăng nhập trên thiết bị khác. Nếu không phải bạn, hãy đổi mật khẩu',
  'auth.loggedOut': 'Đã đăng xuất',
  'chatExport.noTable': 'Câu trả lời này không có bảng để xuất Excel',
  'chatExport.exportedAt': 'Xuất lúc',
  'chatExport.sheet': 'Bảng {index}',
  'auth.googleSignInFailed':
    'Đăng nhập bằng Google không thành công, vui lòng thử lại',
  'auth.googleEmailNeedsPassword':
    'Email này đã có tài khoản LegalMateVN. Hãy đăng nhập bằng mật khẩu một lần, sau đó bạn có thể dùng Google',

  // validation — message dùng chung trong các DTO (class-validator)
  'validation.emailRequired': 'Email là bắt buộc',
  'validation.emailInvalidFormat': 'Email không đúng định dạng',
  'validation.passwordRequired': 'Mật khẩu là bắt buộc',
  'validation.deletionReasonRequired': 'Vui lòng chọn lý do xoá tài khoản',
  'validation.deletionNoteRequired': 'Vui lòng ghi rõ lý do khác',
  'validation.deletionNoteMaxLength': 'Lý do không được vượt quá 500 ký tự',
  'validation.passwordMinLength': 'Mật khẩu phải có ít nhất 8 ký tự',
  'validation.passwordStrength':
    'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt',
  'validation.newPasswordRequired': 'Mật khẩu mới là bắt buộc',
  'validation.newPasswordMinLength': 'Mật khẩu mới phải có ít nhất 8 ký tự',
  'validation.newPasswordStrength':
    'Mật khẩu mới phải có chữ hoa, chữ thường, số và ký tự đặc biệt',
  'validation.currentPasswordRequired': 'Mật khẩu hiện tại là bắt buộc',
  'validation.tokenRequired': 'Token là bắt buộc',
  'validation.nameRequired': 'Họ tên là bắt buộc',
  'validation.nameMinLength': 'Tên phải có ít nhất 4 ký tự',
  'validation.phoneRequired': 'Số điện thoại là bắt buộc',
  'validation.phoneInvalidVN':
    'Số điện thoại phải là số điện thoại Việt Nam hợp lệ',
  'validation.dobRequired': 'Ngày sinh là bắt buộc',
  'validation.dobInvalid': 'Ngày sinh phải là ngày hợp lệ',
  'validation.minAge': 'Bạn phải từ {years} tuổi trở lên',
  'validation.isActiveBoolean': 'isActive phải là kiểu boolean',
  'validation.sessionTitleRequired': 'Tên phiên chat không được để trống',
  'validation.fileRequired': 'File là bắt buộc',

  // user
  'user.emailInUse': 'Email đã được sử dụng',
  'user.emailPendingDeletion':
    'Email này thuộc một tài khoản đã bị xoá và đang chờ xoá vĩnh viễn',
  'user.passwordInvalid': 'Mật khẩu không đúng',
  'user.deletionCodeSent': 'Đã gửi mã xác nhận xoá tài khoản tới email của bạn',
  'user.deletionCodeCooldown':
    'Bạn vừa yêu cầu mã, vui lòng chờ {seconds} giây rồi thử lại',
  'user.deletionCodeInvalid': 'Mã xác nhận không đúng, còn {left} lần thử',
  'user.deletionCodeExpired':
    'Mã xác nhận đã hết hạn hoặc đã dùng hết số lần thử, vui lòng lấy mã mới',
  'user.deletionCodeRequired': 'Vui lòng nhập mã xác nhận gồm 6 chữ số',
  'user.deletionNeedsPassword':
    'Tài khoản có mật khẩu: hãy xác nhận xoá bằng mật khẩu',
  'user.googleUnlinked': 'Đã huỷ liên kết Google',
  'user.googleUnlinkNeedsPassword':
    'Hãy đặt mật khẩu trước khi huỷ liên kết Google, nếu không bạn sẽ không đăng nhập được nữa',
  'user.staffCannotBeDeleted':
    'Không thể xoá tài khoản quản trị viên hoặc kế toán',
  'user.deleteAccountSuccess': 'Tài khoản đã được xoá',
  'user.restoreSuccess': 'Đã khôi phục tài khoản',
  'wallet.insufficientBalance': 'Số dư ví không đủ',
  'wallet.invalidAmount': 'Số tiền không hợp lệ',
  'wallet.ownerNotFound': 'Không tìm thấy ví của người dùng này',
  'wallet.adjustmentTooLarge':
    'Mỗi lần điều chỉnh không được vượt quá 100.000.000đ',
  'wallet.adjustmentNoteRequired': 'Vui lòng ghi lý do điều chỉnh',
  'wallet.adjustSuccess': 'Đã điều chỉnh số dư ví',
  'topup.providerInvalid': 'Cổng thanh toán không hợp lệ',
  'topup.clientInvalid': 'Nơi bắt đầu nạp tiền không hợp lệ',
  'topup.providerUnavailable': 'Cổng thanh toán này hiện chưa sẵn sàng',
  'topup.amountInvalid':
    'Số tiền nạp phải là số nguyên từ 10.000đ đến 50.000.000đ',
  'topup.gatewayError':
    'Không tạo được giao dịch với cổng thanh toán, vui lòng thử lại sau',
  'topup.notFound': 'Không tìm thấy lệnh nạp tiền',

  // invoices
  'invoice.notFound': 'Không tìm thấy hóa đơn với mã tra cứu này',
  'invoice.notIssued': 'Hóa đơn đã bị hủy hoặc thay thế, không gửi lại được',
  'invoice.mailUnavailable': 'Máy chủ gửi email chưa được cấu hình',
  'invoice.mailFailed': 'Không gửi được email, vui lòng thử lại sau',
  'user.deletionBlocked':
    'Không thể xoá tài khoản khi còn tiền trong ví hoặc còn việc chưa xong',
  'user.deletionBlockedByConsultation':
    'Tài khoản còn phiên tư vấn chưa kết thúc, phải xử lý xong trước khi xoá',
  'user.forceDeleteNoteRequired':
    'Vui lòng ghi cách đã hoàn tiền cho người dùng',
  'user.forceDeleteCancelReason': 'Phiên bị huỷ vì tài khoản đã bị xoá',
  'user.deletionBlockedByDispute':
    'Tài khoản còn phiên tư vấn đang khiếu nại, phải xử lý khiếu nại trước khi xoá',
  'bankAccount.notFound': 'Không tìm thấy tài khoản ngân hàng',
  'bankAccount.duplicate': 'Tài khoản ngân hàng này đã được lưu',
  'bankAccount.limitReached': 'Bạn chỉ lưu được tối đa 5 tài khoản ngân hàng',
  'bankAccount.inUse':
    'Tài khoản này đang có lệnh rút chờ duyệt, không xoá được',
  'bankAccount.bankCodeRequired': 'Vui lòng chọn ngân hàng',
  'bankAccount.accountNumberInvalid':
    'Số tài khoản chỉ gồm chữ số, từ 6 đến 32 ký tự',
  'bankAccount.accountHolderRequired': 'Vui lòng nhập tên chủ tài khoản',
  'withdrawal.notFound': 'Không tìm thấy lệnh rút tiền',
  'withdrawal.amountInvalid': 'Số tiền rút không hợp lệ',
  'withdrawal.belowMinimum': 'Số tiền rút thấp hơn mức tối thiểu',
  'withdrawal.dailyLimitReached': 'Bạn đã đạt hạn mức rút tiền trong ngày',
  'withdrawal.codeSent': 'Đã gửi mã xác nhận tới email của bạn',
  'withdrawal.codeRequired': 'Vui lòng nhập mã xác nhận gồm 6 chữ số',
  'withdrawal.codeCooldown':
    'Bạn vừa yêu cầu mã xác nhận, vui lòng đợi {seconds} giây rồi thử lại',
  'withdrawal.codeInvalid': 'Mã xác nhận không đúng, còn {left} lần thử',
  'withdrawal.codeExpired':
    'Mã xác nhận đã hết hạn hoặc không còn dùng được, hãy lấy mã mới',
  'withdrawal.codeOtherRequest':
    'Mã này được gửi cho một yêu cầu khác (số tiền hoặc tài khoản đã đổi), hãy lấy mã mới',
  'withdrawal.notPending': 'Lệnh rút tiền này đã được xử lý',
  'withdrawal.payoutReferenceRequired': 'Vui lòng nhập mã giao dịch ngân hàng',
  'withdrawal.adminNoteRequired': 'Vui lòng ghi lý do từ chối',
  'withdrawal.payoutNotConfigured': 'Chưa bật chi hộ qua PayOS',
  'withdrawal.payoutBankUnsupported':
    'Ngân hàng này chưa chi tự động được, vui lòng chuyển khoản tay',
  'withdrawal.payoutBalanceTooLow': 'Số dư ví PayOS không đủ để chi lệnh này',
  'withdrawal.payoutNotFound': 'PayOS không ghi nhận lệnh chi này',
  'withdrawal.payoutFailed': 'PayOS không chi được lệnh này',
  'user.currentPasswordInvalid': 'Mật khẩu hiện tại không đúng',
  'user.changePasswordSuccess': 'Đổi mật khẩu thành công',
  'user.avatarTypeNotAllowed':
    'Chỉ chấp nhận ảnh định dạng JPEG, PNG hoặc WEBP',
  'user.avatarTooLarge': 'Kích thước ảnh không được vượt quá 3MB',

  // document
  'document.fileTypeNotAllowed':
    'Chỉ chấp nhận file định dạng PDF, DOCX hoặc TXT',
  'document.fileTooLarge': 'Kích thước file không được vượt quá 10MB',
  'document.normalizedContentUnavailable':
    'Tài liệu này chưa có bản nội dung đã chuẩn hóa',
  'document.restoreFileMissing':
    'Không thể khôi phục: file gốc không còn tồn tại trên hệ thống lưu trữ.',
  'document.previewFailed':
    'Không hiển thị được tài liệu này, vui lòng thử lại sau',
  'document.relationSelf': 'Không thể liên kết một văn bản với chính nó',
  'document.relationDuplicate': 'Mỗi văn bản cũ chỉ được liên kết một lần',
  'document.relationTargetMissing':
    'Văn bản cũ được liên kết không tồn tại hoặc đã bị xóa',
  'document.relationCycle':
    'Văn bản cũ này đang liên kết ngược lại văn bản hiện tại',

  // thinking level
  'thinkingLevel.keyRequired': 'Key là bắt buộc',
  'thinkingLevel.keyFormat':
    'Key chỉ được chứa chữ thường, số và dấu gạch dưới',
  'thinkingLevel.keyExists': 'Key "{key}" đã tồn tại',
  'thinkingLevel.labelViRequired': 'Tên hiển thị (VI) là bắt buộc',
  'thinkingLevel.labelEnRequired': 'Tên hiển thị (EN) là bắt buộc',
  'thinkingLevel.minOutputTokenAtLeastOne': 'Max output token phải >= 1',
  'thinkingLevel.maxOutputTokenTooHigh':
    'Max output token vượt quá giới hạn model hỗ trợ',
  'thinkingLevel.targetWordsTooLow': 'Số từ mục tiêu phải >= 10',
  'thinkingLevel.targetWordsTooHigh':
    'Số từ mục tiêu vượt quá giới hạn cho phép',
  'thinkingLevel.styleKeyInvalid': 'Phong cách trả lời không hợp lệ',
  'thinkingLevel.geminiThinkingLevelInvalid':
    'Mức suy nghĩ của Gemini không hợp lệ',
  'thinkingLevel.notFound': 'Không tìm thấy mức độ suy nghĩ',
  'thinkingLevel.noneActive':
    'Không còn mức độ suy nghĩ nào đang bật — admin cần kích hoạt lại ít nhất 1 mức',

  // gemini provider
  'geminiProvider.providerInvalid': 'Kênh gọi Gemini không hợp lệ',

  // gemini model (dropdown selectable list)
  'geminiModel.nameInvalid': 'Tên model Gemini không hợp lệ',
  'geminiModel.nameExists': 'Model "{name}" đã tồn tại',
  'geminiModel.notFound': 'Không tìm thấy model',

  // chat session / chat messages
  'chatSession.notFound': 'Không tìm thấy phiên chat',
  'chatSession.forbidden': 'Bạn không có quyền truy cập phiên chat này',
  'chat.aiUnavailable': 'Hệ thống AI đang gặp sự cố, vui lòng thử lại sau.',
  'chat.attachmentExpired':
    'File "{fileName}" đã hết hạn (đính kèm quá lâu mà chưa gửi), vui lòng xoá và đính kèm lại file này.',
  'chat.contentTooLong':
    'Nội dung tin nhắn quá dài, vui lòng rút gọn hoặc gửi dưới dạng file đính kèm.',
  'chat.messageNotFound': 'Không tìm thấy tin nhắn',
  'chat.exportFailed': 'Không tạo được file Word, vui lòng thử lại sau',
  'chat.feedbackOnlyAssistant': 'Chỉ có thể đánh giá câu trả lời của trợ lý AI',
  'chat.tokenQuotaExceeded':
    'Bạn đã dùng hết giới hạn token trong khung giờ hiện tại. Vui lòng thử lại sau khoảng {minutes} phút.',

  // password reset email
  'mail.resetPasswordSubject': 'Đặt lại mật khẩu - LegalMateVN',
  'mail.resetPasswordGreeting': 'Xin chào,',
  'mail.resetPasswordIntro':
    'Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản LegalMateVN gắn với email này.',
  'mail.resetPasswordCta': 'Nhấn vào đây để đặt lại mật khẩu',
  'mail.resetPasswordExpiry': '(liên kết có hiệu lực trong 15 phút).',
  'mail.resetPasswordIgnore':
    'Nếu bạn không yêu cầu điều này, hãy bỏ qua email này — mật khẩu của bạn sẽ không bị thay đổi.',

  // practice areas
  'practiceArea.notFound': 'Không tìm thấy lĩnh vực',
  'practiceArea.duplicate': 'Tên hoặc slug lĩnh vực đã tồn tại',
  'practiceArea.invalidSelection': 'Có lĩnh vực không tồn tại hoặc đã bị ẩn',
  'practiceArea.slugInvalid': 'Slug chỉ gồm chữ thường, số và dấu gạch ngang',

  // legal documents
  'legal.notFound': 'Không tìm thấy văn bản này',

  // platform settings
  'platformSettings.servicePriceRange':
    'Giá dịch vụ tối thiểu không được lớn hơn giá tối đa',
  'platformSettings.withdrawalRange':
    'Số tiền rút tối thiểu không được lớn hơn hạn mức rút mỗi ngày',
  'platformSettings.newLawyerFeeRange':
    'Phí ưu đãi luật sư mới không được lớn hơn phí nền tảng',

  // lawyer profile & verification
  'lawyer.profileNotFound': 'Không tìm thấy hồ sơ luật sư',
  'lawyer.profileLockedPending': 'Hồ sơ đang chờ duyệt nên chưa thể chỉnh sửa',
  'lawyer.profileNeedsUpdateRequest':
    'Hồ sơ đã được duyệt. Muốn thay đổi, hãy tạo yêu cầu ở mục Cập nhật hồ sơ hành nghề và chờ quản trị viên duyệt.',
  'lawyer.licenseNumberInUse':
    'Số chứng chỉ hành nghề này đã được dùng cho một hồ sơ khác',
  'lawyer.experienceNotFound': 'Không tìm thấy mục học vấn hoặc công tác',
  'lawyer.experienceLimit':
    'Chỉ được thêm tối đa {max} mục học vấn và công tác',
  'lawyer.experienceDateRange': 'Ngày kết thúc phải sau ngày bắt đầu',
  'lawyer.workAddressRequired': 'Nơi đang công tác cần có địa chỉ',
  'lawyer.documentsLocked':
    'Chỉ có thể thay đổi giấy tờ khi hồ sơ ở trạng thái nháp hoặc bị từ chối',
  'lawyer.documentTypeNotAllowed':
    'Chỉ chấp nhận file PDF, JPEG, PNG hoặc WEBP',
  'lawyer.documentTooLarge': 'Kích thước file không được vượt quá 10MB',
  'lawyer.documentEmpty': 'File rỗng, vui lòng chọn file khác',
  'lawyer.documentLimit': 'Chỉ được tải lên tối đa {max} giấy tờ',
  'lawyer.documentNotFound': 'Không tìm thấy giấy tờ',
  'lawyer.invalidFileToken': 'Liên kết xem file không hợp lệ hoặc đã hết hạn',
  'lawyer.cannotSubmit':
    'Chỉ có thể gửi duyệt khi hồ sơ ở trạng thái nháp hoặc bị từ chối',
  'lawyer.profileIncomplete': 'Hồ sơ còn thiếu thông tin, chưa thể gửi duyệt',
  'lawyer.statusChanged':
    'Trạng thái hồ sơ vừa thay đổi, vui lòng tải lại trang',
  'lawyer.notPendingReview': 'Hồ sơ không ở trạng thái chờ duyệt',
  'lawyer.rejectReasonLength': 'Lý do từ chối phải từ 10 đến 1000 ký tự',
  'lawyer.credentialUpdateNotAllowed':
    'Chỉ luật sư đã được duyệt mới gửi được yêu cầu cập nhật hồ sơ',
  'lawyer.credentialUpdateExists':
    'Bạn đang có một yêu cầu cập nhật chưa hoàn tất',
  'lawyer.credentialUpdateNotFound': 'Không có yêu cầu cập nhật nào đang mở',
  'lawyer.credentialUpdateEmpty': 'Yêu cầu chưa có thay đổi nào',
  'lawyer.credentialUpdateIncomplete':
    'Sau khi cập nhật, hồ sơ sẽ thiếu thông tin bắt buộc',
  'lawyer.noPendingCredentialUpdate':
    'Hồ sơ không có yêu cầu cập nhật nào đang chờ duyệt',

  // lawyer services & open hours
  'lawyer.serviceNotFound': 'Không tìm thấy dịch vụ',
  'lawyer.serviceLimit': 'Chỉ được tạo tối đa {max} dịch vụ',
  'lawyer.servicePracticeArea':
    'Lĩnh vực của dịch vụ phải là một lĩnh vực hành nghề của bạn',
  'lawyer.serviceNotBookable':
    'Dịch vụ phải cho phép đặt lịch hẹn hoặc tư vấn ngay',
  'lawyer.serviceDurationStep': 'Thời lượng phải là bội số của {step} phút',
  'lawyer.servicePriceRange': 'Giá dịch vụ phải từ {min}đ đến {max}đ',
  'lawyer.serviceInUse':
    'Dịch vụ đã có lượt đặt nên không xoá được, bạn có thể tắt dịch vụ',
  'lawyer.availabilityNotFound': 'Không tìm thấy khung giờ',
  'lawyer.availabilityRange': 'Giờ kết thúc phải sau giờ bắt đầu',
  'lawyer.availabilityStep':
    'Giờ bắt đầu và kết thúc phải theo bước {step} phút',
  'lawyer.availabilityPast': 'Khung giờ đã qua',
  'lawyer.availabilityHorizon': 'Chỉ được mở lịch trong {days} ngày tới',
  'lawyer.availabilityOverlap': 'Khung giờ bị trùng với một khung giờ đã mở',
  'lawyer.availabilityBooked':
    'Khung giờ đã có {count} lịch hẹn nên chưa xoá được',
  'lawyer.availabilityLocked':
    'Khung giờ có lịch hẹn đã bắt đầu hoặc đã quá hạn huỷ nên chưa xoá được',

  // consultations
  'consultation.requested': 'Đã gửi yêu cầu tư vấn',
  'consultation.serviceNotFound':
    'Dịch vụ không tồn tại hoặc đã ngừng nhận đặt lịch',
  'consultation.scheduledNotAllowed': 'Dịch vụ này không nhận đặt lịch hẹn',
  'consultation.lawyerNotAccepting': 'Luật sư đang tạm ngừng nhận yêu cầu mới',
  'consultation.startStep': 'Giờ bắt đầu phải theo bước {step} phút',
  'consultation.startPast': 'Giờ hẹn đã qua, vui lòng chọn giờ khác',
  'consultation.startHorizon': 'Chỉ đặt được lịch trong {days} ngày tới',
  'consultation.slotUnavailable':
    'Luật sư không còn mở lịch vào giờ này, vui lòng chọn giờ khác',
  'consultation.slotTaken': 'Giờ này vừa có người đặt, vui lòng chọn giờ khác',
  'consultation.clientBusy': 'Bạn đã có một lịch tư vấn khác trùng giờ này',
  'consultation.problemRequired': 'Vui lòng mô tả vấn đề cần tư vấn',
  'consultation.problemTooLong': 'Mô tả vấn đề tối đa {max} ký tự',
  'consultation.notFound': 'Không tìm thấy lịch hẹn',
  'consultation.statusChanged':
    'Lịch hẹn vừa thay đổi trạng thái, vui lòng tải lại trang',
  'consultation.cannotRespond': 'Yêu cầu này không còn chờ bạn trả lời',
  'consultation.cannotCancel': 'Lịch hẹn này không huỷ được nữa',
  'consultation.cancelCutoff':
    'Chỉ huỷ được chậm nhất {minutes} phút trước giờ hẹn',
  'consultation.cannotSubmitSummary':
    'Chỉ gửi được kết quả tư vấn khi phiên đang diễn ra',
  'consultation.reasonRequired': 'Vui lòng cho khách hàng biết lý do',
  'consultation.reasonTooLong': 'Lý do tối đa {max} ký tự',
  'consultation.summaryRequired': 'Vui lòng nhập tóm tắt buổi tư vấn',
  'consultation.legalBasisRequired': 'Vui lòng nhập căn cứ pháp lý',
  'consultation.recommendationsRequired':
    'Vui lòng nhập khuyến nghị cho khách hàng',
  'consultation.accepted': 'Đã nhận lịch hẹn',
  'consultation.rejected': 'Đã từ chối yêu cầu',
  'consultation.cancelled': 'Đã huỷ lịch hẹn',
  'consultation.completed': 'Đã gửi kết quả tư vấn',
  'consultation.instantRequested': 'Đã gửi yêu cầu tư vấn ngay',
  'consultation.instantNotAllowed': 'Dịch vụ này không nhận tư vấn ngay',
  'consultation.lawyerNotAvailableNow':
    'Luật sư hiện không sẵn sàng tư vấn ngay',
  'consultation.lawyerBusy':
    'Luật sư đang bận với một buổi tư vấn khác, vui lòng thử lại sau hoặc chọn luật sư khác',
  'consultation.instantScheduleConflict':
    'Bạn có lịch hẹn khác trong khoảng thời gian của buổi tư vấn này, không nhận được',
  'consultation.adminCancelNotAllowed':
    'Chỉ huỷ được phiên đã hết giờ mà luật sư chưa gửi kết quả tư vấn',
  'consultation.adminCancelled': 'Đã huỷ phiên và hoàn tiền cho khách hàng',
  'consultation.cannotCancelForAbsence':
    'Chỉ huỷ được khi luật sư chưa nhắn tin hay gọi cho bạn sau {minutes} phút kể từ giờ bắt đầu',
  'consultation.cancelledForAbsence':
    'Đã huỷ lịch hẹn vì luật sư không có mặt, bạn được hoàn toàn bộ tiền',
  'consultation.transcriptNotAvailable':
    'Chỉ xem được tin nhắn của phiên quá giờ chưa có kết quả, đang khiếu nại hoặc bị báo cáo',

  // consultation reminder email
  'mail.consultationReminderSubject': 'Nhắc lịch: "{service}" lúc {startAt}',
  'mail.consultationReminderGreeting': 'Xin chào {name},',
  'mail.consultationReminderBody':
    'Buổi tư vấn "{service}" với {counterpart} sẽ bắt đầu sau khoảng {minutes} phút, lúc {startAt}.',
  'mail.consultationReminderCta': 'Xem lịch hẹn',
  // The new-lawyer fee (accountant-voucher.md § B8 L1).
  'mail.newLawyerFeeStartedSubject':
    'Chào mừng bạn: phí nền tảng chỉ {percent}% đến {endsAt}',
  'mail.newLawyerFeeStartedBody':
    'Hồ sơ của bạn đã được duyệt. Đến {endsAt}, phí nền tảng của bạn chỉ {percent}%: khách thuê trước thời điểm đó được tính {percent}%, kể cả khi phiên diễn ra sau. Sau thời điểm đó phí là {standard}%.',
  'mail.newLawyerFeeEndingSubject':
    'Ưu đãi phí {percent}% kết thúc lúc {endsAt}',
  'mail.newLawyerFeeEndingBody':
    'Ưu đãi phí {percent}% kết thúc lúc {endsAt}. Khách thuê trước thời điểm này vẫn tính {percent}%; sau đó phí là {standard}%.',
  'mail.newLawyerFeeEndedSubject': 'Ưu đãi thành viên mới đã kết thúc',
  'mail.newLawyerFeeEndedBody':
    'Ưu đãi thành viên mới đã kết thúc. Phí nền tảng từ nay là {standard}%.',
  'mail.newLawyerFeeCta': 'Xem dịch vụ của bạn',
  'mail.withdrawalCodeSubject': 'Mã xác nhận rút tiền LegalMateVN: {code}',
  'mail.withdrawalCodeIntro':
    'Bạn đang yêu cầu rút {amount}đ về tài khoản {account}. Mã xác nhận của bạn:',
  'mail.withdrawalCodeExpiry':
    'Mã có hiệu lực trong {minutes} phút và chỉ dùng được cho đúng yêu cầu này.',
  'mail.withdrawalCodeWarning':
    'Nếu bạn không yêu cầu rút tiền, đừng đưa mã này cho ai và hãy đổi mật khẩu ngay.',
  'mail.deletionCodeSubject': 'Mã xác nhận xoá tài khoản LegalMateVN: {code}',
  'mail.deletionCodeIntro':
    'Bạn đang yêu cầu xoá tài khoản LegalMateVN. Mã xác nhận của bạn:',
  'mail.deletionCodeExpiry': 'Mã có hiệu lực trong {minutes} phút.',
  'mail.deletionCodeWarning':
    'Nếu bạn không yêu cầu xoá tài khoản, đừng đưa mã này cho ai.',
  'mail.invoiceSubject':
    'Hóa đơn điện tử LegalMateVN – ký hiệu {series}, số {number}',
  'mail.invoiceGreeting': 'Xin chào {name},',
  'mail.invoiceBody':
    'LegalMateVN gửi bạn hóa đơn giá trị gia tăng cho dịch vụ đã hoàn thành, đính kèm thư này dưới dạng PDF.',
  'mail.invoiceDetails':
    'Ký hiệu: {series} · Số: {number} · Ngày: {date}<br>Dịch vụ: {item}<br>Tổng tiền thanh toán: {amount} đ',
  'mail.invoiceLookup':
    'Mã tra cứu: {code}. Bạn có thể tra cứu và tải lại hóa đơn tại',
  'mail.invoiceCta': 'trang tra cứu hóa đơn',

  // reviews
  'review.notFound': 'Không tìm thấy đánh giá',
  'review.notCompleted': 'Chỉ đánh giá được buổi tư vấn đã hoàn thành',
  'review.alreadyExists':
    'Bạn đã đánh giá buổi tư vấn này, hãy sửa đánh giá cũ',
  'review.ratingRange': 'Vui lòng chọn từ 1 đến 5 sao',
  'review.commentTooLong': 'Nhận xét tối đa {max} ký tự',
  'review.created': 'Cảm ơn bạn đã đánh giá',
  'review.hidden': 'Đã ẩn đánh giá',
  'review.shown': 'Đã hiện lại đánh giá',

  // reports & disputes
  'report.notFound': 'Không tìm thấy báo cáo',
  'report.created': 'Đã gửi, quản trị viên sẽ xem xét sớm',
  'report.cannotReport': 'Chưa thể báo cáo luật sư cho lịch hẹn này',
  'report.cannotDispute':
    'Chỉ khiếu nại được buổi tư vấn đã hoàn thành, trong thời gian thu nhập của luật sư còn chờ',
  'report.alreadyOpen':
    'Bạn đã có một báo cáo cùng loại đang chờ xử lý cho lịch hẹn này',
  'report.disputeExists': 'Buổi tư vấn này đã được khiếu nại',
  'report.descriptionLength': 'Nội dung phải từ {min} đến {max} ký tự',
  'report.notOpen': 'Báo cáo này đã được xử lý',
  'report.adminNoteRequired': 'Vui lòng ghi kết quả xử lý',
  'report.refundAmountInvalid': 'Số tiền hoàn không hợp lệ',
  'report.refundAmountRange': 'Số tiền hoàn phải từ 1đ đến {max}đ',
  'report.refundOnlyForDispute': 'Chỉ hoàn tiền khi chấp nhận một khiếu nại',
  'report.resolved': 'Đã xử lý báo cáo',

  // Nhắn tin trong phiên tư vấn (bước 6)
  'conversation.notFound': 'Không tìm thấy cuộc trò chuyện',
  'conversation.notYours': 'Bạn không tham gia cuộc trò chuyện này',
  'message.empty': 'Vui lòng nhập nội dung tin nhắn',
  'message.tooManyAttachments': 'Mỗi tin nhắn chỉ gửi tối đa {max} tệp',
  // The inbox line for a message that carries files and no text
  // (previewOfAttachments) — what was sent, not what it was called.
  'message.imageSent': 'Đã gửi 1 ảnh',
  'message.imagesSent': 'Đã gửi {count} ảnh',
  'message.fileSent': 'Đã gửi 1 tệp',
  'message.filesSent': 'Đã gửi {count} tệp',
  'message.tooLong': 'Tin nhắn tối đa {max} ký tự',
  'message.badCursor': 'Trang tin nhắn không hợp lệ',
  'message.no_active_consultation':
    'Chỉ nhắn tin được khi buổi tư vấn đang diễn ra, hoặc trước giờ hẹn {minutes} phút',
  'message.consultation_ended': 'Buổi tư vấn đã kết thúc, phòng tư vấn đã đóng',
  'message.attachmentEmpty': 'File rỗng',
  'message.attachmentTooLarge': 'File tối đa 10MB',
  'message.attachmentTypeNotAllowed':
    'Chỉ gửi được file PDF, JPG, PNG hoặc WEBP',
  'message.invalidFileToken': 'Liên kết file không hợp lệ hoặc đã hết hạn',
  'message.recipient_deleted': 'Bạn không thể nhắn cho tài khoản này nữa',
  'message.recipient_inactive': 'Tài khoản tạm thời không hoạt động',
  'message.voiceSent': 'Tin nhắn thoại',
  'message.voiceTypeNotAllowed': 'Tệp ghi âm không hợp lệ',
  'message.voiceDurationInvalid': 'Tin nhắn thoại dài tối đa 5 phút',
  'message.voiceWaveformInvalid':
    'Dữ liệu sóng âm của tin nhắn thoại không hợp lệ',
  'message.notFound': 'Không tìm thấy tin nhắn',
  'message.replyNotFound': 'Không tìm thấy tin nhắn được trả lời',
  'message.recalled': 'Tin nhắn đã được thu hồi',
  'message.recallNotMine': 'Chỉ thu hồi được tin nhắn của chính bạn',
  'message.recallExpired': 'Chỉ thu hồi được tin nhắn trong vòng {hours} giờ',
  'message.reactionNotAllowed': 'Biểu cảm không hợp lệ',
  'message.cannotActOnRecalled': 'Tin nhắn đã được thu hồi',
  'message.cannotActOnCall':
    'Cuộc gọi trong luồng tin không trả lời, thả cảm xúc hay thu hồi được',
  'message.callAnswered': 'Cuộc gọi · {duration}',
  'message.callMissed': 'Cuộc gọi nhỡ',
  'message.callNoAnswer': 'Không có người trả lời',
  'message.callDeclined': 'Cuộc gọi bị từ chối',
  'message.callDeclinedByYou': 'Bạn đã từ chối cuộc gọi',
  'message.durationMinutesSeconds': '{minutes} phút {seconds} giây',
  'message.durationMinutes': '{minutes} phút',
  'message.durationSeconds': '{seconds} giây',
  'realtime.deviceRequired': 'Thiếu mã thiết bị',
  'realtime.deviceNotRegistered': 'Thiết bị chưa được đăng ký',
  'realtime.unavailable': 'Chưa bật kết nối realtime',

  // call — gọi điện trong phiên tư vấn
  'call.unavailable': 'Tính năng gọi điện chưa được bật',
  'call.notACallService': 'Dịch vụ của phiên này không bao gồm gọi điện',
  'call.notInProgress': 'Chỉ gọi được trong lúc phiên tư vấn đang diễn ra',

  // assistant data — dữ liệu trợ lý AI đọc cho luật sư/admin
  'assistantData.invalidToken': 'Token dữ liệu không hợp lệ hoặc đã hết hạn',
  'assistantData.wrongRole': 'Token dữ liệu không dành cho vai này',
  'assistantData.badDate': 'Ngày phải có dạng YYYY-MM-DD',
  'assistantData.badRange': 'Ngày bắt đầu phải trước ngày kết thúc',
  'assistantData.rangeTooLong': 'Khoảng thời gian tối đa là 366 ngày',

  // payout batches — chi hàng loạt (accountant-voucher.md § A4)
  'withdrawal.batchEmpty': 'Vui lòng chọn ít nhất một lệnh rút tiền',
  'withdrawal.batchTooLarge': 'Mỗi lần chỉ chi được tối đa {max} lệnh',
  'withdrawal.batchNothingToSend':
    'Không có lệnh nào trong các lệnh đã chọn chi qua PayOS được',
  'withdrawal.batchBalanceTooLow':
    'Số dư PayOS {balance}, cần {needed}. Chưa gửi lệnh nào.',
  'payoutBatch.notFound': 'Không tìm thấy lô chi',
  'payoutBatch.nothingToBatch':
    'Không có lệnh nào trong các lệnh đã chọn còn chờ chi',
  'payoutBatch.notManual': 'Chỉ lô chi tay mới xác nhận hoặc huỷ được',
  'payoutBatch.notOpen': 'Lô chi này đã đóng',
  'payoutBatch.alreadyStarted':
    'Lô đã có dòng được xác nhận nên không huỷ được nữa. Hãy đánh dấu thất bại các dòng chưa chuyển.',
  'payoutBatch.lineNotInBatch':
    'Lệnh {code} không còn chờ xác nhận trong lô này',
  'payoutBatch.referenceRequired':
    'Nhập mã giao dịch ngân hàng cho lệnh {code}, hoặc một mã chung cho cả lô',
  'payoutBatch.failReasonRequired': 'Ghi lý do thất bại cho lệnh {code}',
  'payoutBatch.duplicateLine': 'Lệnh {code} được gửi hai lần',
  'promotionReport.badRange': 'Ngày bắt đầu phải trước ngày kết thúc',
  'promotionReport.rangeTooLong': 'Mỗi báo cáo tối đa 2 năm',

  // promotion fund + voucher campaigns (accountant-voucher.md V1)
  'promotion.amountInvalid': 'Số tiền phải từ 1.000đ tới 1 tỷ đồng',
  'promotion.bankReferenceRequired': 'Vui lòng nhập mã giao dịch ngân hàng',
  'promotion.fundingNotFound': 'Không tìm thấy lần nạp quỹ',
  'promotion.revenueTooLow':
    'Doanh thu phí hiện không đủ để chuyển số tiền này',
  'promotion.returnExceedsFree':
    'Chỉ chuyển về được phần quỹ chưa cam kết cho chiến dịch nào ({free})',
  'voucher.nameRequired': 'Vui lòng nhập tên chiến dịch',
  'voucher.discountInvalid': 'Mức giảm không hợp lệ',
  'voucher.quotaInvalid': 'Số lượt dùng phải từ 1 trở lên',
  'voucher.budgetInvalid': 'Ngân sách không hợp lệ',
  'voucher.rejectReasonRequired': 'Vui lòng ghi lý do từ chối',
  'voucher.codeInvalid': 'Mã voucher gồm 4–20 chữ in hoa hoặc số, không dấu',
  'voucher.codeTaken': 'Mã voucher này đã được dùng cho chiến dịch khác',
  'voucher.percentInvalid': 'Mức giảm theo % phải là số nguyên từ 1 tới 50',
  'voucher.fixedInvalid': 'Mức giảm cố định phải từ 1.000đ',
  'voucher.maxDiscountFixed': 'Chỉ đặt mức giảm tối đa cho voucher giảm theo %',
  'voucher.maxDiscountInvalid': 'Mức giảm tối đa phải từ 1.000đ',
  'voucher.percentAboveFee':
    'Mức giảm không được vượt phí nền tảng ({fee}%) khi bật "Không giảm quá phí nền tảng của phiên". Hạ mức giảm hoặc tắt giới hạn (kế toán sẽ được cảnh báo)',
  'voucher.periodOver': 'Thời gian kết thúc phải ở tương lai',
  'voucher.periodInvalid': 'Thời gian kết thúc phải sau thời gian bắt đầu',
  'voucher.budgetTooSmall': 'Ngân sách phải đủ cho ít nhất một voucher',
  'voucher.campaignNotFound': 'Không tìm thấy chiến dịch',
  'voucher.notEditable': 'Chỉ sửa được chiến dịch nháp hoặc bị từ chối',
  'voucher.notSubmittable': 'Chiến dịch này không gửi duyệt được',
  'voucher.notPendingApproval': 'Chiến dịch không còn chờ duyệt',
  'voucher.notActive': 'Chiến dịch không đang chạy',
  'voucher.alreadyOver': 'Chiến dịch đã hết thời gian',
  'voucher.fundTooLow':
    'Quỹ khuyến mãi còn trống {free}, chưa đủ ngân sách {budget}. Nạp thêm quỹ hoặc giảm ngân sách.',
  'voucher.fundExhausted': 'Quỹ khuyến mãi tạm hết, voucher chưa dùng được',
  'voucher.campaignUnavailable':
    'Voucher không còn dùng được (chiến dịch đã kết thúc hoặc hết lượt)',

  // client vouchers (accountant-voucher.md V2)
  'voucher.codeRequired': 'Vui lòng nhập mã voucher',
  'voucher.codeNotFound': 'Mã voucher không đúng',
  'voucher.codeOver': 'Chương trình của mã voucher này đã kết thúc',
  'voucher.alreadyClaimed': 'Bạn đã có voucher này trong Ví voucher',
  'voucher.firstBookingOnly':
    'Voucher này chỉ dành cho khách chưa từng thuê luật sư',
  'voucher.audienceInvalid': 'Vui lòng chọn người nhận voucher',
  'voucher.registeredSinceRequired': 'Vui lòng chọn ngày đăng ký',
  'voucher.emailsRequired': 'Vui lòng nhập ít nhất một email',
  'voucher.emailsTooMany': 'Mỗi lần phát tối đa {max} email',
  'voucher.emailInvalid': 'Danh sách có email không hợp lệ',

  // hiring with a voucher (accountant-voucher.md V3)
  'voucher.notFound': 'Không tìm thấy voucher trong Ví voucher của bạn',
  'voucher.alreadyUsed': 'Voucher này đã được dùng',
  'voucher.notStarted': 'Voucher chưa tới thời gian sử dụng',
  'voucher.scheduledOnly': 'Voucher này chỉ dùng cho lịch hẹn đặt trước',
  'voucher.instantOnly': 'Voucher này chỉ dùng cho tư vấn ngay',
  'voucher.belowMinPrice':
    'Gói dịch vụ chưa đủ giá tối thiểu để dùng voucher này',

  // fee programmes for lawyers (accountant-voucher.md § B8 L2)
  'feePromotion.notFound': 'Không tìm thấy chương trình phí',
  'feePromotion.nameRequired': 'Vui lòng nhập tên chương trình (3–160 ký tự)',
  'feePromotion.feeInvalid': 'Phí ưu đãi phải từ 0,01% đến 99,99%',
  'feePromotion.feeNotLower':
    'Phí ưu đãi phải thấp hơn phí nền tảng chuẩn hiện tại ({standard}%)',
  'feePromotion.periodInvalid':
    'Thời gian kết thúc phải sau thời gian bắt đầu và sau thời điểm hiện tại',
  'feePromotion.periodTooLong': 'Một chương trình kéo dài tối đa {days} ngày',
  'feePromotion.audienceInvalid': 'Đối tượng không hợp lệ',
  'feePromotion.practiceAreasRequired': 'Vui lòng chọn ít nhất một lĩnh vực',
  'feePromotion.practiceAreaNotFound': 'Có lĩnh vực không tồn tại',
  'feePromotion.emailsRequired': 'Vui lòng nhập ít nhất một email luật sư',
  'feePromotion.emailsTooMany': 'Tối đa {max} email mỗi chương trình',
  'feePromotion.emailInvalid': 'Danh sách có email không hợp lệ',
  'feePromotion.noLawyerFound': 'Không email nào là của luật sư đã được duyệt',
  'feePromotion.maxInvalid': 'Số phiên tối đa phải từ 1 đến {max}',
  'feePromotion.alreadyEnded': 'Chương trình này đã kết thúc',
} as const;

const en: Record<keyof typeof vi, string> = {
  'common.ok': 'Success',
  'common.created': 'Created successfully',
  'common.badRequest': 'Bad request',
  'common.unauthorized': 'Unauthorized',
  'common.forbidden': 'Forbidden',
  'common.notFound': 'Resource not found',
  'common.conflict': 'Resource already exists',
  'common.tooManyRequests': 'Too many requests, please try again later',
  'common.internalServerError': 'Internal server error',
  'common.actionForbidden':
    'You do not have permission to perform this action!',
  'common.payloadTooLarge': 'The uploaded file is larger than allowed',

  'auth.invalidCredentials': 'Incorrect account or password',
  'auth.accountLocked': 'Your account has been locked',
  'auth.accountDeleted':
    'This account has been deleted. Contact an administrator to restore it',
  'auth.resetLinkInvalid': 'This password reset link is invalid or has expired',
  'auth.forgotPasswordCooldown':
    'You just requested a password reset, please try again in a few minutes',
  'auth.forgotPasswordSuccess':
    'If that email exists in our system, we have sent password reset instructions',
  'auth.resetPasswordSuccess': 'Password reset successfully',
  'auth.useLawyerPortal':
    'This is a lawyer account, please sign in on the lawyer sign-in page',
  'auth.useUserPortal':
    'This is a client account, please sign in on the client sign-in page',
  'auth.useAdminPortal':
    'This is an administrator account, please sign in on the admin page',
  'auth.notAdmin': 'This account does not have administrator access',
  'auth.registerCheckEmail':
    'Signed up. Open the email we just sent to confirm your account',
  'auth.termsRequired':
    'You need to agree to the Terms of Use and the Privacy Policy to sign up',
  'auth.emailNotVerified':
    'This email address is not confirmed yet. Open the link in the email we sent when you signed up',
  'auth.verificationEmailSent':
    'If this email is waiting to be confirmed, we have sent the link again. Check your inbox, including Spam',
  'auth.verificationEmailCooldown':
    'You just asked for a new confirmation email, please try again in a few minutes',
  'auth.identityUnavailable':
    'Sign-in is temporarily unavailable, please try again in a few minutes',
  'auth.sessionExpired': 'Your session has expired, please sign in again',
  'auth.signedInElsewhere':
    'Your account was just signed in on another device. If that was not you, change your password',
  'auth.loggedOut': 'Signed out',
  'chatExport.noTable': 'This answer has no table to export to Excel',
  'chatExport.exportedAt': 'Exported at',
  'chatExport.sheet': 'Table {index}',
  'auth.googleSignInFailed': 'Signing in with Google failed, please try again',
  'auth.googleEmailNeedsPassword':
    'This email already has a LegalMateVN account. Sign in with its password once, then you can use Google',

  'validation.emailRequired': 'Email is required',
  'validation.emailInvalidFormat': 'Invalid email format',
  'validation.passwordRequired': 'Password is required',
  'validation.deletionReasonRequired':
    'Please choose why you are deleting your account',
  'validation.deletionNoteRequired': 'Please describe your other reason',
  'validation.deletionNoteMaxLength':
    'The reason must not exceed 500 characters',
  'validation.passwordMinLength': 'Password must be at least 8 characters',
  'validation.passwordStrength':
    'Password must contain an uppercase letter, a lowercase letter, a number, and a special character',
  'validation.newPasswordRequired': 'New password is required',
  'validation.newPasswordMinLength':
    'New password must be at least 8 characters',
  'validation.newPasswordStrength':
    'New password must contain an uppercase letter, a lowercase letter, a number, and a special character',
  'validation.currentPasswordRequired': 'Current password is required',
  'validation.tokenRequired': 'Token is required',
  'validation.nameRequired': 'Full name is required',
  'validation.nameMinLength': 'Name must be at least 4 characters',
  'validation.phoneRequired': 'Phone number is required',
  'validation.phoneInvalidVN':
    'Phone number must be a valid Vietnamese phone number',
  'validation.dobRequired': 'Date of birth is required',
  'validation.dobInvalid': 'Date of birth must be a valid date',
  'validation.minAge': 'You must be at least {years} years old',
  'validation.isActiveBoolean': 'isActive must be a boolean',
  'validation.sessionTitleRequired': 'Chat session title cannot be empty',
  'validation.fileRequired': 'File is required',

  'user.emailInUse': 'Email is already in use',
  'user.emailPendingDeletion':
    'This email belongs to a deleted account waiting to be permanently removed',
  'user.passwordInvalid': 'Incorrect password',
  'user.deletionCodeSent': 'An account deletion code was sent to your email',
  'user.deletionCodeCooldown':
    'You just asked for a code, please wait {seconds} seconds and try again',
  'user.deletionCodeInvalid': 'Wrong confirmation code, {left} tries left',
  'user.deletionCodeExpired':
    'The confirmation code has expired or ran out of tries, please get a new one',
  'user.deletionCodeRequired': 'Please enter the 6-digit confirmation code',
  'user.deletionNeedsPassword':
    'This account has a password: confirm the deletion with it',
  'user.googleUnlinked': 'Google is no longer linked',
  'user.googleUnlinkNeedsPassword':
    'Set a password before unlinking Google, or you could no longer sign in',
  'user.staffCannotBeDeleted':
    'Admin and accountant accounts cannot be deleted',
  'user.deleteAccountSuccess': 'Account deleted',
  'user.restoreSuccess': 'Account restored',
  'wallet.insufficientBalance': 'Insufficient wallet balance',
  'wallet.invalidAmount': 'Invalid amount',
  'wallet.ownerNotFound': "This user's wallet was not found",
  'wallet.adjustmentTooLarge': 'One adjustment cannot exceed 100,000,000 VND',
  'wallet.adjustmentNoteRequired': 'Please give a reason for the adjustment',
  'wallet.adjustSuccess': 'Wallet balance adjusted',
  'topup.providerInvalid': 'Invalid payment gateway',
  'topup.clientInvalid': 'Invalid top-up client',
  'topup.providerUnavailable':
    'This payment gateway is not available right now',
  'topup.amountInvalid':
    'The top-up amount must be a whole number from 10,000 to 50,000,000 VND',
  'topup.gatewayError':
    'Could not create the payment with the gateway, please try again later',
  'topup.notFound': 'Top-up order not found',

  // invoices
  'invoice.notFound': 'No invoice has this lookup code',
  'invoice.notIssued':
    'This invoice was cancelled or replaced and cannot be resent',
  'invoice.mailUnavailable': 'No mail server is configured',
  'invoice.mailFailed': 'The email could not be sent, please try again later',
  'user.deletionBlocked':
    'This account cannot be deleted while it still holds money or has unfinished business',
  'user.deletionBlockedByConsultation':
    'This account still has an unfinished consultation; settle it before deleting',
  'user.forceDeleteNoteRequired': 'Please record how the money was given back',
  'user.forceDeleteCancelReason': 'Cancelled because the account was deleted',
  'user.deletionBlockedByDispute':
    'This account still has a consultation under dispute; settle the dispute before deleting',
  'bankAccount.notFound': 'Bank account not found',
  'bankAccount.duplicate': 'This bank account is already saved',
  'bankAccount.limitReached': 'You can save at most 5 bank accounts',
  'bankAccount.inUse':
    'This account has a withdrawal waiting for review and cannot be removed',
  'bankAccount.bankCodeRequired': 'Please choose a bank',
  'bankAccount.accountNumberInvalid':
    'The account number must be 6 to 32 digits',
  'bankAccount.accountHolderRequired': "Please enter the account holder's name",
  'withdrawal.notFound': 'Withdrawal request not found',
  'withdrawal.amountInvalid': 'Invalid withdrawal amount',
  'withdrawal.belowMinimum': 'The amount is below the withdrawal minimum',
  'withdrawal.dailyLimitReached':
    'You have reached your withdrawal limit for today',
  'withdrawal.codeSent': 'A confirmation code was sent to your email',
  'withdrawal.codeRequired': 'Please enter the 6-digit confirmation code',
  'withdrawal.codeCooldown':
    'You just asked for a code, please wait {seconds} seconds and try again',
  'withdrawal.codeInvalid': 'Wrong confirmation code, {left} tries left',
  'withdrawal.codeExpired':
    'The confirmation code has expired or can no longer be used, ask for a new one',
  'withdrawal.codeOtherRequest':
    'This code was sent for another request (the amount or account changed), ask for a new one',
  'withdrawal.notPending': 'This withdrawal request has already been processed',
  'withdrawal.payoutReferenceRequired':
    'Please enter the bank transaction reference',
  'withdrawal.adminNoteRequired': 'Please give a reason for the rejection',
  'withdrawal.payoutNotConfigured': 'PayOS payouts are not enabled',
  'withdrawal.payoutBankUnsupported':
    'This bank cannot be paid automatically; transfer it by hand',
  'withdrawal.payoutBalanceTooLow':
    'The PayOS wallet does not hold enough for this payout',
  'withdrawal.payoutNotFound': 'PayOS has no record of this payout',
  'withdrawal.payoutFailed': 'PayOS could not pay this out',
  'user.currentPasswordInvalid': 'Current password is incorrect',
  'user.changePasswordSuccess': 'Password changed successfully',
  'user.avatarTypeNotAllowed': 'Only JPEG, PNG, and WEBP images are allowed',
  'user.avatarTooLarge': 'File size must not exceed 3MB',

  'document.fileTypeNotAllowed': 'Only PDF, DOCX, and TXT files are allowed',
  'document.fileTooLarge': 'File size must not exceed 10MB',
  'document.normalizedContentUnavailable':
    'Normalized content is not available for this document yet',
  'document.restoreFileMissing':
    'Cannot restore: the original file no longer exists in storage.',
  'document.previewFailed':
    'This document cannot be shown right now, please try again later',
  'document.relationSelf': 'A document cannot be linked to itself',
  'document.relationDuplicate': 'Each older document can only be linked once',
  'document.relationTargetMissing':
    'The linked older document does not exist or has been deleted',
  'document.relationCycle':
    'This older document already links back to the current document',

  'thinkingLevel.keyRequired': 'Key is required',
  'thinkingLevel.keyFormat':
    'Key can only contain lowercase letters, digits, and underscores',
  'thinkingLevel.keyExists': 'Key "{key}" already exists',
  'thinkingLevel.labelViRequired': 'Display name (VI) is required',
  'thinkingLevel.labelEnRequired': 'Display name (EN) is required',
  'thinkingLevel.minOutputTokenAtLeastOne': 'Max output token must be >= 1',
  'thinkingLevel.maxOutputTokenTooHigh':
    'Max output token exceeds the limit supported by the model',
  'thinkingLevel.targetWordsTooLow': 'Target word count must be >= 10',
  'thinkingLevel.targetWordsTooHigh':
    'Target word count exceeds the allowed limit',
  'thinkingLevel.styleKeyInvalid': 'Invalid response style',
  'thinkingLevel.geminiThinkingLevelInvalid': 'Invalid Gemini thinking level',
  'thinkingLevel.notFound': 'Thinking level not found',
  'thinkingLevel.noneActive':
    'No thinking level is currently active — an admin needs to re-enable at least one',

  'geminiProvider.providerInvalid': 'Invalid Gemini provider',

  'geminiModel.nameInvalid': 'Invalid Gemini model name',
  'geminiModel.nameExists': 'Model "{name}" already exists',
  'geminiModel.notFound': 'Model not found',

  'chatSession.notFound': 'Chat session not found',
  'chatSession.forbidden':
    'You do not have permission to access this chat session',
  'chat.aiUnavailable':
    'The AI system is currently experiencing issues, please try again later.',
  'chat.attachmentExpired':
    'File "{fileName}" has expired (it was attached too long before sending) — please remove it and attach the file again.',
  'chat.contentTooLong':
    'The message content is too long — please shorten it or send it as an attachment instead.',
  'chat.messageNotFound': 'Message not found',
  'chat.exportFailed':
    'The Word file could not be made, please try again later',
  'chat.feedbackOnlyAssistant':
    'Only answers from the AI assistant can be rated',
  'chat.tokenQuotaExceeded':
    'You have used up your token quota for the current window. Please try again in about {minutes} minute(s).',

  'mail.resetPasswordSubject': 'Reset your password - LegalMateVN',
  'mail.resetPasswordGreeting': 'Hello,',
  'mail.resetPasswordIntro':
    'We received a request to reset the password for the LegalMateVN account linked to this email.',
  'mail.resetPasswordCta': 'Click here to reset your password',
  'mail.resetPasswordExpiry': '(this link is valid for 15 minutes).',
  'mail.resetPasswordIgnore':
    'If you did not request this, please ignore this email — your password will remain unchanged.',

  'practiceArea.notFound': 'Practice area not found',
  'practiceArea.duplicate':
    'A practice area with this name or slug already exists',
  'practiceArea.invalidSelection':
    'Some practice areas do not exist or are hidden',
  'practiceArea.slugInvalid':
    'Slug may only contain lowercase letters, digits and hyphens',

  'legal.notFound': 'This document does not exist',

  'platformSettings.servicePriceRange':
    'The minimum service price cannot exceed the maximum',
  'platformSettings.withdrawalRange':
    'The minimum withdrawal cannot exceed the daily withdrawal limit',
  'platformSettings.newLawyerFeeRange':
    'The new-lawyer fee cannot exceed the platform fee',

  'lawyer.profileNotFound': 'Lawyer profile not found',
  'lawyer.profileLockedPending':
    'Your profile is under review and cannot be edited yet',
  'lawyer.profileNeedsUpdateRequest':
    'Your profile is approved. To change it, send a request from the profile update section and wait for an admin to approve it.',
  'lawyer.licenseNumberInUse':
    'This license number is already used by another profile',
  'lawyer.experienceNotFound': 'Education or work entry not found',
  'lawyer.experienceLimit':
    'You can add at most {max} education and work entries',
  'lawyer.experienceDateRange': 'The end date must be after the start date',
  'lawyer.workAddressRequired': 'A current workplace needs its address',
  'lawyer.documentsLocked':
    'Documents can only be changed while the profile is a draft or rejected',
  'lawyer.documentTypeNotAllowed':
    'Only PDF, JPEG, PNG or WEBP files are accepted',
  'lawyer.documentTooLarge': 'The file must not exceed 10MB',
  'lawyer.documentEmpty': 'The file is empty, please choose another one',
  'lawyer.documentLimit': 'You can upload at most {max} documents',
  'lawyer.documentNotFound': 'Document not found',
  'lawyer.invalidFileToken': 'The file link is invalid or has expired',
  'lawyer.cannotSubmit':
    'You can only submit while the profile is a draft or rejected',
  'lawyer.profileIncomplete':
    'Your profile is missing information and cannot be submitted yet',
  'lawyer.statusChanged':
    'The profile status just changed, please reload the page',
  'lawyer.notPendingReview': 'This profile is not waiting for review',
  'lawyer.rejectReasonLength':
    'The rejection reason must be between 10 and 1000 characters',
  'lawyer.credentialUpdateNotAllowed':
    'Only approved lawyers can request a profile update',
  'lawyer.credentialUpdateExists':
    'You already have a profile update in progress',
  'lawyer.credentialUpdateNotFound': 'There is no open profile update request',
  'lawyer.credentialUpdateEmpty': 'The request does not change anything yet',
  'lawyer.credentialUpdateIncomplete':
    'After this update the profile would miss required information',
  'lawyer.noPendingCredentialUpdate':
    'This profile has no update waiting for review',

  // lawyer services & open hours
  'lawyer.serviceNotFound': 'Service not found',
  'lawyer.serviceLimit': 'You can create at most {max} services',
  'lawyer.servicePracticeArea':
    "The service's practice area must be one of your practice areas",
  'lawyer.serviceNotBookable':
    'A service must allow scheduled or instant consultations',
  'lawyer.serviceDurationStep':
    'The duration must be a multiple of {step} minutes',
  'lawyer.servicePriceRange': 'The price must be between {min} and {max} VND',
  'lawyer.serviceInUse':
    'This service has bookings and cannot be deleted; you can switch it off instead',
  'lawyer.availabilityNotFound': 'Time window not found',
  'lawyer.availabilityRange': 'The end time must be after the start time',
  'lawyer.availabilityStep':
    'Start and end times must be on {step}-minute steps',
  'lawyer.availabilityPast': 'This time window is already over',
  'lawyer.availabilityHorizon':
    'You can only open hours within the next {days} days',
  'lawyer.availabilityOverlap':
    'This time window overlaps one you already opened',
  'lawyer.availabilityBooked':
    'This time window has {count} booking(s) and cannot be removed yet',
  'lawyer.availabilityLocked':
    'This time window has a booking that has started or is past the cancellation deadline, so it cannot be removed yet',

  // consultations
  'consultation.requested': 'Consultation request sent',
  'consultation.serviceNotFound':
    'This service does not exist or no longer takes bookings',
  'consultation.scheduledNotAllowed':
    'This service does not take scheduled bookings',
  'consultation.lawyerNotAccepting':
    'This lawyer is not taking new requests for now',
  'consultation.startStep': 'The start time must be on {step}-minute steps',
  'consultation.startPast': 'This time has passed, please pick another one',
  'consultation.startHorizon': 'You can only book within the next {days} days',
  'consultation.slotUnavailable':
    'The lawyer no longer has this time open, please pick another one',
  'consultation.slotTaken':
    'Someone just booked this time, please pick another one',
  'consultation.clientBusy':
    'You already have another consultation at this time',
  'consultation.problemRequired': 'Please describe what you need advice on',
  'consultation.problemTooLong':
    'The description can be at most {max} characters',
  'consultation.notFound': 'Consultation not found',
  'consultation.statusChanged':
    'This consultation just changed, please reload the page',
  'consultation.cannotRespond':
    'This request is no longer waiting for your answer',
  'consultation.cannotCancel': 'This consultation can no longer be cancelled',
  'consultation.cancelCutoff':
    'You can cancel up to {minutes} minutes before the start',
  'consultation.cannotSubmitSummary':
    'The outcome can only be sent while the consultation is in progress',
  'consultation.reasonRequired': 'Please tell the client why',
  'consultation.reasonTooLong': 'The reason can be at most {max} characters',
  'consultation.summaryRequired': 'Please write a summary of the consultation',
  'consultation.legalBasisRequired': 'Please give the legal basis',
  'consultation.recommendationsRequired':
    'Please give your recommendations to the client',
  'consultation.accepted': 'Booking accepted',
  'consultation.rejected': 'Request rejected',
  'consultation.cancelled': 'Booking cancelled',
  'consultation.completed': 'Outcome sent',
  'consultation.instantRequested': 'Instant consultation requested',
  'consultation.instantNotAllowed':
    'This service does not take instant consultations',
  'consultation.lawyerNotAvailableNow':
    'This lawyer is not available for an instant consultation right now',
  'consultation.lawyerBusy':
    'This lawyer is busy with another consultation, please try again later or pick another lawyer',
  'consultation.instantScheduleConflict':
    'You have another booking during this consultation, so it cannot be accepted',
  'consultation.adminCancelNotAllowed':
    'Only a consultation past its time with no outcome can be cancelled here',
  'consultation.adminCancelled':
    'Consultation cancelled and the client refunded',
  'consultation.cannotCancelForAbsence':
    'You can cancel only when the lawyer has not messaged or called you {minutes} minutes after the start',
  'consultation.cancelledForAbsence':
    'Booking cancelled because the lawyer did not turn up; you get everything back',
  'consultation.transcriptNotAvailable':
    'Messages are only shown for a consultation past its time with no outcome, under dispute or reported',

  // consultation reminder email
  'mail.consultationReminderSubject': 'Reminder: "{service}" at {startAt}',
  'mail.consultationReminderGreeting': 'Hello {name},',
  'mail.consultationReminderBody':
    'Your consultation "{service}" with {counterpart} starts in about {minutes} minutes, at {startAt}.',
  'mail.consultationReminderCta': 'View the consultation',
  'mail.newLawyerFeeStartedSubject':
    'Welcome: the platform fee is only {percent}% until {endsAt}',
  'mail.newLawyerFeeStartedBody':
    'Your profile has been approved. Until {endsAt}, your platform fee is only {percent}%: clients who hire you before then are charged {percent}%, even if the consultation takes place later. After that the fee is {standard}%.',
  'mail.newLawyerFeeEndingSubject': 'Your {percent}% fee ends at {endsAt}',
  'mail.newLawyerFeeEndingBody':
    'Your {percent}% fee ends at {endsAt}. Clients who hire you before then are still charged {percent}%; after that the fee is {standard}%.',
  'mail.newLawyerFeeEndedSubject': 'Your new-member offer has ended',
  'mail.newLawyerFeeEndedBody':
    'Your new-member offer has ended. The platform fee is now {standard}%.',
  'mail.newLawyerFeeCta': 'View your services',
  'mail.withdrawalCodeSubject': 'Your LegalMateVN withdrawal code: {code}',
  'mail.withdrawalCodeIntro':
    'You are asking to withdraw {amount} VND to {account}. Your confirmation code:',
  'mail.withdrawalCodeExpiry':
    'The code is valid for {minutes} minutes and only for this request.',
  'mail.withdrawalCodeWarning':
    "If you didn't ask to withdraw, don't share this code with anyone and change your password now.",
  'mail.deletionCodeSubject': 'Your LegalMateVN account deletion code: {code}',
  'mail.deletionCodeIntro':
    'You asked to delete your LegalMateVN account. Your confirmation code:',
  'mail.deletionCodeExpiry': 'The code works for {minutes} minutes.',
  'mail.deletionCodeWarning':
    'If you did not ask to delete your account, do not share this code with anyone.',
  'mail.invoiceSubject':
    'LegalMateVN e-invoice – series {series}, number {number}',
  'mail.invoiceGreeting': 'Hello {name},',
  'mail.invoiceBody':
    'LegalMateVN sends you the VAT invoice for the service you received, attached to this email as a PDF.',
  'mail.invoiceDetails':
    'Series: {series} · Number: {number} · Date: {date}<br>Service: {item}<br>Total paid: {amount} VND',
  'mail.invoiceLookup':
    'Lookup code: {code}. You can look the invoice up and download it again on',
  'mail.invoiceCta': 'the invoice lookup page',

  // reviews
  'review.notFound': 'Review not found',
  'review.notCompleted': 'Only a completed consultation can be reviewed',
  'review.alreadyExists':
    'You already reviewed this consultation; edit that review instead',
  'review.ratingRange': 'Please pick 1 to 5 stars',
  'review.commentTooLong': 'The comment can be at most {max} characters',
  'review.created': 'Thanks for your review',
  'review.hidden': 'Review hidden',
  'review.shown': 'Review shown again',

  // reports & disputes
  'report.notFound': 'Report not found',
  'report.created': 'Sent; an admin will look into it soon',
  'report.cannotReport': 'You cannot report the lawyer for this booking yet',
  'report.cannotDispute':
    "Only a completed consultation can be disputed, while the lawyer's earning is still on hold",
  'report.alreadyOpen':
    'You already have an open report of this kind for this booking',
  'report.disputeExists': 'This consultation has already been disputed',
  'report.descriptionLength':
    'The description must be between {min} and {max} characters',
  'report.notOpen': 'This report has already been handled',
  'report.adminNoteRequired': 'Please write down the decision',
  'report.refundAmountInvalid': 'Invalid refund amount',
  'report.refundAmountRange': 'The refund must be between 1 and {max} VND',
  'report.refundOnlyForDispute': 'A refund only goes with an upheld dispute',
  'report.resolved': 'Report handled',

  // Consultation chat (step 6)
  'conversation.notFound': 'Conversation not found',
  'conversation.notYours': 'You are not part of this conversation',
  'message.empty': 'Please type a message',
  'message.tooManyAttachments': 'A message carries at most {max} files',
  'message.imageSent': 'Sent a photo',
  'message.imagesSent': 'Sent {count} photos',
  'message.fileSent': 'Sent a file',
  'message.filesSent': 'Sent {count} files',
  'message.tooLong': 'A message can be at most {max} characters',
  'message.badCursor': 'Invalid message page',
  'message.no_active_consultation':
    'You can only send messages while the consultation is in progress, or {minutes} minutes before it starts',
  'message.consultation_ended':
    'The consultation is over and its room has closed',
  'message.attachmentEmpty': 'The file is empty',
  'message.attachmentTooLarge': 'A file can be at most 10MB',
  'message.attachmentTypeNotAllowed':
    'Only PDF, JPG, PNG or WEBP files can be sent',
  'message.invalidFileToken': 'This file link is invalid or has expired',
  'message.recipient_deleted': 'You can no longer message this account',
  'message.recipient_inactive': 'This account is temporarily inactive',
  'message.voiceSent': 'Voice message',
  'message.voiceTypeNotAllowed': 'This recording is not a valid audio file',
  'message.voiceDurationInvalid': 'A voice message can be at most 5 minutes',
  'message.voiceWaveformInvalid': 'The voice message waveform is not valid',
  'message.notFound': 'Message not found',
  'message.replyNotFound': 'The message being replied to was not found',
  'message.recalled': 'This message was unsent',
  'message.recallNotMine': 'You can only unsend your own messages',
  'message.recallExpired': 'Messages can only be unsent within {hours} hours',
  'message.reactionNotAllowed': 'This reaction is not available',
  'message.cannotActOnRecalled': 'This message was unsent',
  'message.cannotActOnCall':
    'A call in the thread cannot be replied to, reacted to or unsent',
  'message.callAnswered': 'Call · {duration}',
  'message.callMissed': 'Missed call',
  'message.callNoAnswer': 'No answer',
  'message.callDeclined': 'Call declined',
  'message.callDeclinedByYou': 'You declined the call',
  'message.durationMinutesSeconds': '{minutes} min {seconds} s',
  'message.durationMinutes': '{minutes} min',
  'message.durationSeconds': '{seconds} s',
  'realtime.deviceRequired': 'Device id is required',
  'realtime.deviceNotRegistered': 'This device is not registered',
  'realtime.unavailable': 'Realtime is not enabled',

  'call.unavailable': 'Calling is not enabled',
  'call.notACallService': 'This consultation was not hired as a call',
  'call.notInProgress': 'Calls are only possible while the consultation runs',

  'assistantData.invalidToken': 'The data token is invalid or has expired',
  'assistantData.wrongRole': 'This data token is not for this role',
  'assistantData.badDate': 'Dates must look like YYYY-MM-DD',
  'assistantData.badRange': 'The start date must come before the end date',
  'assistantData.rangeTooLong': 'A range can be at most 366 days',

  // payout batches (accountant-voucher.md § A4)
  'withdrawal.batchEmpty': 'Please choose at least one withdrawal request',
  'withdrawal.batchTooLarge': 'At most {max} requests can be paid at once',
  'withdrawal.batchNothingToSend':
    'None of the chosen requests can be paid through PayOS',
  'withdrawal.batchBalanceTooLow':
    'The PayOS balance is {balance}, {needed} is needed. Nothing was sent.',
  'payoutBatch.notFound': 'Payout batch not found',
  'payoutBatch.nothingToBatch': 'None of the chosen requests is still waiting',
  'payoutBatch.notManual':
    'Only a batch paid by hand can be confirmed or cancelled',
  'payoutBatch.notOpen': 'This payout batch is closed',
  'payoutBatch.alreadyStarted':
    'Some lines of this batch are already confirmed, so it cannot be cancelled. Mark the lines not transferred as failed instead.',
  'payoutBatch.lineNotInBatch':
    'Request {code} is no longer waiting for confirmation in this batch',
  'payoutBatch.referenceRequired':
    "Enter the bank's transaction reference for request {code}, or one for the whole batch",
  'payoutBatch.failReasonRequired': 'Give a reason why request {code} failed',
  'payoutBatch.duplicateLine': 'Request {code} was sent twice',
  'promotionReport.badRange': 'The start date must come before the end date',
  'promotionReport.rangeTooLong': 'A report covers at most 2 years',

  // promotion fund + voucher campaigns (accountant-voucher.md V1)
  'promotion.amountInvalid':
    'The amount must be between 1,000đ and 1 billion đ',
  'promotion.bankReferenceRequired':
    "Please enter the bank's transaction reference",
  'promotion.fundingNotFound': 'Funding not found',
  'promotion.revenueTooLow': 'Fee revenue is too low to move this amount',
  'promotion.returnExceedsFree':
    'Only the part of the fund no campaign was promised can go back ({free})',
  'voucher.nameRequired': 'Please name the campaign',
  'voucher.discountInvalid': 'Invalid discount',
  'voucher.quotaInvalid': 'The quota must be at least 1',
  'voucher.budgetInvalid': 'Invalid budget',
  'voucher.rejectReasonRequired': 'Please give a reason',
  'voucher.codeInvalid': 'A voucher code is 4–20 capital letters or digits',
  'voucher.codeTaken': 'This voucher code is already used by another campaign',
  'voucher.percentInvalid':
    'A percent discount must be a whole number from 1 to 50',
  'voucher.fixedInvalid': 'A fixed discount must be at least 1,000đ',
  'voucher.maxDiscountFixed': 'Only a percent discount takes a maximum',
  'voucher.maxDiscountInvalid': 'The maximum discount must be at least 1,000đ',
  'voucher.percentAboveFee':
    'The discount can\'t exceed the platform fee ({fee}%) while "Never more than the session\'s platform fee" is on. Lower it or turn the cap off (the accountant is warned)',
  'voucher.periodOver': 'The end must be in the future',
  'voucher.periodInvalid': 'The end must be after the start',
  'voucher.budgetTooSmall': 'The budget must cover at least one voucher',
  'voucher.campaignNotFound': 'Campaign not found',
  'voucher.notEditable': 'Only a draft or a refused campaign can be edited',
  'voucher.notSubmittable': 'This campaign cannot be submitted',
  'voucher.notPendingApproval':
    'The campaign is no longer waiting for approval',
  'voucher.notActive': 'The campaign is not running',
  'voucher.alreadyOver': 'The campaign is already over',
  'voucher.fundTooLow':
    'The promotion fund has {free} free, short of the {budget} budget. Top up the fund or lower the budget.',
  'voucher.fundExhausted':
    'The promotion fund is empty for now; the voucher cannot be used',
  'voucher.campaignUnavailable':
    'The voucher can no longer be used (the campaign ended or ran out)',

  // client vouchers (accountant-voucher.md V2)
  'voucher.codeRequired': 'Please enter a voucher code',
  'voucher.codeNotFound': 'This voucher code is not valid',
  'voucher.codeOver': "This voucher code's campaign has ended",
  'voucher.alreadyClaimed': 'This voucher is already in your vouchers',
  'voucher.firstBookingOnly':
    'This voucher is only for clients who have never hired a lawyer',
  'voucher.audienceInvalid': 'Please choose who gets the voucher',
  'voucher.registeredSinceRequired': 'Please pick a sign-up date',
  'voucher.emailsRequired': 'Please enter at least one e-mail address',
  'voucher.emailsTooMany': 'At most {max} e-mail addresses at a time',
  'voucher.emailInvalid': 'The list has an invalid e-mail address',

  // hiring with a voucher (accountant-voucher.md V3)
  'voucher.notFound': 'This voucher is not in your vouchers',
  'voucher.alreadyUsed': 'This voucher has already been used',
  'voucher.notStarted': 'This voucher cannot be used yet',
  'voucher.scheduledOnly': 'This voucher is for scheduled consultations only',
  'voucher.instantOnly': 'This voucher is for instant consultations only',
  'voucher.belowMinPrice':
    "This service's price is below the voucher's minimum",

  // fee programmes for lawyers (accountant-voucher.md § B8 L2)
  'feePromotion.notFound': 'Fee programme not found',
  'feePromotion.nameRequired': 'Enter a programme name (3–160 characters)',
  'feePromotion.feeInvalid': 'The fee must be between 0.01% and 99.99%',
  'feePromotion.feeNotLower':
    'The fee must be below the current standard platform fee ({standard}%)',
  'feePromotion.periodInvalid':
    'The end must be after the start and in the future',
  'feePromotion.periodTooLong': 'A programme lasts at most {days} days',
  'feePromotion.audienceInvalid': 'Invalid audience',
  'feePromotion.practiceAreasRequired': 'Choose at least one practice area',
  'feePromotion.practiceAreaNotFound': 'A practice area does not exist',
  'feePromotion.emailsRequired': "Enter at least one lawyer's email",
  'feePromotion.emailsTooMany': 'At most {max} emails per programme',
  'feePromotion.emailInvalid': 'The list has an invalid email',
  'feePromotion.noLawyerFound': 'None of the emails is an approved lawyer',
  'feePromotion.maxInvalid': 'The limit must be between 1 and {max}',
  'feePromotion.alreadyEnded': 'This programme has already ended',
};

export type MessageKey = keyof typeof vi;

const dictionaries: Record<Locale, Record<MessageKey, string>> = { vi, en };

function isMessageKey(value: string): value is MessageKey {
  return Object.hasOwn(vi, value);
}

const DEFAULT_LOCALE_FALLBACK: Locale = 'vi';

// Trả về text đã dịch theo locale hiện tại (đọc qua AsyncLocalStorage) nếu
// `key` khớp 1 key trong dictionary; ngược lại trả nguyên văn `key` — cho
// phép gọi an toàn với text đã là literal cuối cùng (vd message do thư viện
// ngoài như class-validator/passport sinh ra) mà không cần kiểm tra trước.
export function t(
  key: string,
  params?: Record<string, string | number>,
): string {
  if (!isMessageKey(key)) {
    return key;
  }

  const locale = getCurrentLocale();
  let text =
    dictionaries[locale][key] ?? dictionaries[DEFAULT_LOCALE_FALLBACK][key];

  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      text = text.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }

  return text;
}
