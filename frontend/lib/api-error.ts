type ApiErrorResponse = {
  response?: {
    data?: {
      message?: string | string[];
    };
  };
};

// Backend (LocaleMiddleware + AllExceptionsFilter, xem src/i18n bên backend)
// đã dịch message theo đúng Accept-Language mà apiClient gửi lên — chỉ cần
// hiển thị nguyên văn, không cần dịch lại ở đây.
export function getApiErrorMessage(err: unknown): string | null {
  if (typeof err !== "object" || err === null || !("response" in err)) {
    return null;
  }

  const message = (err as ApiErrorResponse).response?.data?.message;

  if (Array.isArray(message)) {
    return message.join(", ");
  }

  return message ?? null;
}

type ApiErrorStatus = {
  response?: {
    status?: number;
  };
};

// 401 ở đây đã được apiClient's response interceptor xử lý xong (logout +
// redirect về trang login) trước khi rơi tới catch của các store action —
// log gọn 1 dòng thay vì in cả AxiosError/stack trace cho một lỗi đã "handled".
export function logStoreError(label: string, err: unknown): void {
  const status =
    typeof err === "object" && err !== null && "response" in err
      ? (err as ApiErrorStatus).response?.status
      : undefined;

  if (status === 401) {
    console.warn(`${label}: phiên đăng nhập đã hết hạn, đang chuyển về trang login.`);
    return;
  }

  console.error(label, err);
}
