type ApiErrorResponse = {
  response?: {
    data?: {
      message?: string | string[];
    };
  };
};

// The backend (LocaleMiddleware + AllExceptionsFilter, see src/i18n on
// the backend) has already translated the message according to the
// Accept-Language apiClient sent — just display it verbatim, no need to
// translate it again here.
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

// A 401 here has already been fully handled by apiClient's response
// interceptor (logout + redirect to the login page) before falling into
// a store action's catch — logs one short line instead of printing the
// whole AxiosError/stack trace for an error that's already "handled".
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
