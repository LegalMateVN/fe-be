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
  'common.tooManyRequests': 'Bạn đã thao tác quá nhiều lần. Vui lòng thử lại sau ít phút.',
  'common.internalServerError': 'Đã xảy ra lỗi hệ thống',
  'common.actionForbidden': 'Bạn không có quyền thực hiện hành động này!',

  // auth
  'auth.invalidCredentials': 'Email hoặc mật khẩu không chính xác',
  'auth.accountLocked': 'Tài khoản của bạn đã bị khóa',
  'auth.resetLinkInvalid': 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
  'auth.forgotPasswordCooldown': 'Bạn vừa yêu cầu đặt lại mật khẩu, vui lòng thử lại sau ít phút',
  'auth.forgotPasswordSuccess': 'Nếu email tồn tại trong hệ thống, chúng tôi đã gửi hướng dẫn đặt lại mật khẩu',
  'auth.resetPasswordSuccess': 'Đặt lại mật khẩu thành công',

  // validation — message dùng chung trong các DTO (class-validator)
  'validation.emailRequired': 'Email là bắt buộc',
  'validation.emailInvalidFormat': 'Email không đúng định dạng',
  'validation.passwordRequired': 'Mật khẩu là bắt buộc',
  'validation.passwordMinLength': 'Mật khẩu phải có ít nhất 8 ký tự',
  'validation.passwordStrength': 'Mật khẩu phải có chữ hoa, chữ thường, số và ký tự đặc biệt',
  'validation.newPasswordRequired': 'Mật khẩu mới là bắt buộc',
  'validation.newPasswordMinLength': 'Mật khẩu mới phải có ít nhất 8 ký tự',
  'validation.newPasswordStrength': 'Mật khẩu mới phải có chữ hoa, chữ thường, số và ký tự đặc biệt',
  'validation.currentPasswordRequired': 'Mật khẩu hiện tại là bắt buộc',
  'validation.tokenRequired': 'Token là bắt buộc',
  'validation.nameRequired': 'Họ tên là bắt buộc',
  'validation.nameMinLength': 'Tên phải có ít nhất 4 ký tự',
  'validation.phoneRequired': 'Số điện thoại là bắt buộc',
  'validation.phoneInvalidVN': 'Số điện thoại phải là số điện thoại Việt Nam hợp lệ',
  'validation.dobRequired': 'Ngày sinh là bắt buộc',
  'validation.dobInvalid': 'Ngày sinh phải là ngày hợp lệ',
  'validation.minAge': 'Bạn phải từ {years} tuổi trở lên',
  'validation.isActiveBoolean': 'isActive phải là kiểu boolean',
  'validation.sessionTitleRequired': 'Tên phiên chat không được để trống',
  'validation.fileRequired': 'File là bắt buộc',

  // user
  'user.emailInUse': 'Email đã được sử dụng',
  'user.currentPasswordInvalid': 'Mật khẩu hiện tại không đúng',
  'user.changePasswordSuccess': 'Đổi mật khẩu thành công',
  'user.avatarTypeNotAllowed': 'Chỉ chấp nhận ảnh định dạng JPEG, PNG hoặc WEBP',
  'user.avatarTooLarge': 'Kích thước ảnh không được vượt quá 3MB',

  // document
  'document.fileTypeNotAllowed': 'Chỉ chấp nhận file định dạng PDF, DOCX hoặc TXT',
  'document.fileTooLarge': 'Kích thước file không được vượt quá 10MB',
  'document.normalizedContentUnavailable': 'Tài liệu này chưa có bản nội dung đã chuẩn hóa',
  'document.restoreFileMissing': 'Không thể khôi phục: file gốc không còn tồn tại trên hệ thống lưu trữ.',

  // thinking level
  'thinkingLevel.keyRequired': 'Key là bắt buộc',
  'thinkingLevel.keyFormat': 'Key chỉ được chứa chữ thường, số và dấu gạch dưới',
  'thinkingLevel.keyExists': 'Key "{key}" đã tồn tại',
  'thinkingLevel.labelViRequired': 'Tên hiển thị (VI) là bắt buộc',
  'thinkingLevel.labelEnRequired': 'Tên hiển thị (EN) là bắt buộc',
  'thinkingLevel.minOutputTokenAtLeastOne': 'Max output token phải >= 1',
  'thinkingLevel.maxOutputTokenTooHigh': 'Max output token vượt quá giới hạn model hỗ trợ',
  'thinkingLevel.targetWordsTooLow': 'Số từ mục tiêu phải >= 10',
  'thinkingLevel.targetWordsTooHigh': 'Số từ mục tiêu vượt quá giới hạn cho phép',
  'thinkingLevel.styleKeyInvalid': 'Phong cách trả lời không hợp lệ',
  'thinkingLevel.notFound': 'Không tìm thấy mức độ suy nghĩ',
  'thinkingLevel.noneActive': 'Không còn mức độ suy nghĩ nào đang bật — admin cần kích hoạt lại ít nhất 1 mức',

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
  'common.actionForbidden': 'You do not have permission to perform this action!',

  'auth.invalidCredentials': 'Invalid email or password',
  'auth.accountLocked': 'Your account has been locked',
  'auth.resetLinkInvalid': 'This password reset link is invalid or has expired',
  'auth.forgotPasswordCooldown':
    'You just requested a password reset, please try again in a few minutes',
  'auth.forgotPasswordSuccess':
    'If that email exists in our system, we have sent password reset instructions',
  'auth.resetPasswordSuccess': 'Password reset successfully',

  'validation.emailRequired': 'Email is required',
  'validation.emailInvalidFormat': 'Invalid email format',
  'validation.passwordRequired': 'Password is required',
  'validation.passwordMinLength': 'Password must be at least 8 characters',
  'validation.passwordStrength':
    'Password must contain an uppercase letter, a lowercase letter, a number, and a special character',
  'validation.newPasswordRequired': 'New password is required',
  'validation.newPasswordMinLength': 'New password must be at least 8 characters',
  'validation.newPasswordStrength':
    'New password must contain an uppercase letter, a lowercase letter, a number, and a special character',
  'validation.currentPasswordRequired': 'Current password is required',
  'validation.tokenRequired': 'Token is required',
  'validation.nameRequired': 'Full name is required',
  'validation.nameMinLength': 'Name must be at least 4 characters',
  'validation.phoneRequired': 'Phone number is required',
  'validation.phoneInvalidVN': 'Phone number must be a valid Vietnamese phone number',
  'validation.dobRequired': 'Date of birth is required',
  'validation.dobInvalid': 'Date of birth must be a valid date',
  'validation.minAge': 'You must be at least {years} years old',
  'validation.isActiveBoolean': 'isActive must be a boolean',
  'validation.sessionTitleRequired': 'Chat session title cannot be empty',
  'validation.fileRequired': 'File is required',

  'user.emailInUse': 'Email is already in use',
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

  'thinkingLevel.keyRequired': 'Key is required',
  'thinkingLevel.keyFormat': 'Key can only contain lowercase letters, digits, and underscores',
  'thinkingLevel.keyExists': 'Key "{key}" already exists',
  'thinkingLevel.labelViRequired': 'Display name (VI) is required',
  'thinkingLevel.labelEnRequired': 'Display name (EN) is required',
  'thinkingLevel.minOutputTokenAtLeastOne': 'Max output token must be >= 1',
  'thinkingLevel.maxOutputTokenTooHigh':
    'Max output token exceeds the limit supported by the model',
  'thinkingLevel.targetWordsTooLow': 'Target word count must be >= 10',
  'thinkingLevel.targetWordsTooHigh': 'Target word count exceeds the allowed limit',
  'thinkingLevel.styleKeyInvalid': 'Invalid response style',
  'thinkingLevel.notFound': 'Thinking level not found',
  'thinkingLevel.noneActive':
    'No thinking level is currently active — an admin needs to re-enable at least one',

  'geminiProvider.providerInvalid': 'Invalid Gemini provider',

  'geminiModel.nameInvalid': 'Invalid Gemini model name',
  'geminiModel.nameExists': 'Model "{name}" already exists',
  'geminiModel.notFound': 'Model not found',

  'chatSession.notFound': 'Chat session not found',
  'chatSession.forbidden': 'You do not have permission to access this chat session',
  'chat.aiUnavailable': 'The AI system is currently experiencing issues, please try again later.',
  'chat.attachmentExpired':
    'File "{fileName}" has expired (it was attached too long before sending) — please remove it and attach the file again.',
  'chat.contentTooLong':
    'The message content is too long — please shorten it or send it as an attachment instead.',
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
};

export type MessageKey = keyof typeof vi;

const dictionaries: Record<Locale, Record<MessageKey, string>> = { vi, en };

function isMessageKey(value: string): value is MessageKey {
  return Object.prototype.hasOwnProperty.call(vi, value);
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
  let text = dictionaries[locale][key] ?? dictionaries[DEFAULT_LOCALE_FALLBACK][key];

  if (params) {
    for (const [paramKey, paramValue] of Object.entries(params)) {
      text = text.replaceAll(`{${paramKey}}`, String(paramValue));
    }
  }

  return text;
}
