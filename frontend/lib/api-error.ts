type ApiErrorResponse = {
  response?: {
    data?: {
      message?: string | string[];
    };
  };
};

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
