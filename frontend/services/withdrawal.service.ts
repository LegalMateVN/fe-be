import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminWithdrawal,
  BankAccount,
  BankAccountPayload,
  Withdrawal,
  WithdrawalCodeSent,
  WithdrawalOptions,
  WithdrawalStatus,
} from "@/types/withdrawal";

export async function getBankAccounts(): Promise<BankAccount[]> {
  const response =
    await apiClient.get<ApiEnvelope<BankAccount[]>>("/bank-accounts");
  return response.data.data;
}

export async function createBankAccount(
  payload: BankAccountPayload,
): Promise<BankAccount> {
  const response = await apiClient.post<ApiEnvelope<BankAccount>>(
    "/bank-accounts",
    payload,
  );
  return response.data.data;
}

export async function updateBankAccount(
  id: number,
  payload: Partial<BankAccountPayload>,
): Promise<BankAccount> {
  const response = await apiClient.patch<ApiEnvelope<BankAccount>>(
    `/bank-accounts/${id}`,
    payload,
  );
  return response.data.data;
}

// Refused while a withdrawal to it is still waiting for an admin.
export async function deleteBankAccount(id: number): Promise<void> {
  await apiClient.delete(`/bank-accounts/${id}`);
}

export async function getWithdrawalOptions(): Promise<WithdrawalOptions> {
  const response = await apiClient.get<ApiEnvelope<WithdrawalOptions>>(
    "/wallets/me/withdrawals/options",
  );
  return response.data.data;
}

// Mails the owner a 6-digit code for this account and amount — after the
// backend checked the request would go through. One a minute.
export async function sendWithdrawalCode(
  bankAccountId: number,
  amount: number,
): Promise<WithdrawalCodeSent> {
  const response = await apiClient.post<ApiEnvelope<WithdrawalCodeSent>>(
    "/wallets/me/withdrawals/code",
    { bankAccountId, amount },
  );
  return response.data.data;
}

// Needs the code mailed for the same account and amount. The money leaves
// the balance right away and comes back if the request is rejected or
// cancelled.
export async function createWithdrawal(
  bankAccountId: number,
  amount: number,
  code: string,
): Promise<Withdrawal> {
  const response = await apiClient.post<ApiEnvelope<Withdrawal>>(
    "/wallets/me/withdrawals",
    { bankAccountId, amount, code },
  );
  return response.data.data;
}

export async function getWithdrawals(
  params: PageQueryParams,
): Promise<PaginatedResponse<Withdrawal>> {
  const response = await apiClient.get<ApiEnvelope<Withdrawal[]>>(
    "/wallets/me/withdrawals",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function cancelWithdrawal(id: number): Promise<Withdrawal> {
  const response = await apiClient.post<ApiEnvelope<Withdrawal>>(
    `/wallets/me/withdrawals/${id}/cancel`,
  );
  return response.data.data;
}

// ── Admin ────────────────────────────────────────────────────────────────

export async function getAdminWithdrawals(
  params: PageQueryParams & { status?: WithdrawalStatus },
): Promise<PaginatedResponse<AdminWithdrawal>> {
  const response = await apiClient.get<ApiEnvelope<AdminWithdrawal[]>>(
    "/admin/withdrawals",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

// Only after the bank transfer went through: the money leaves for good.
export async function payWithdrawal(
  id: number,
  payoutReference: string,
  adminNote?: string,
): Promise<AdminWithdrawal> {
  const response = await apiClient.post<ApiEnvelope<AdminWithdrawal>>(
    `/admin/withdrawals/${id}/pay`,
    { payoutReference, adminNote },
  );
  return response.data.data;
}

// Hands the transfer to PayOS (§3.3, "Chi hộ tự động"). The request comes
// back as `processing` and only turns into `paid` once PayOS reports the
// money arrived.
export async function sendWithdrawalPayout(
  id: number,
): Promise<AdminWithdrawal> {
  const response = await apiClient.post<ApiEnvelope<AdminWithdrawal>>(
    `/admin/withdrawals/${id}/payout`,
  );
  return response.data.data;
}

// Whether this deployment has PayOS payout keys at all; without them the
// queue only offers recording a transfer made by hand.
export async function getPayoutStatus(): Promise<boolean> {
  const response = await apiClient.get<ApiEnvelope<{ available: boolean }>>(
    "/admin/withdrawals/payout-status",
  );
  return response.data.data.available;
}

export async function rejectWithdrawal(
  id: number,
  adminNote: string,
): Promise<AdminWithdrawal> {
  const response = await apiClient.post<ApiEnvelope<AdminWithdrawal>>(
    `/admin/withdrawals/${id}/reject`,
    { adminNote },
  );
  return response.data.data;
}
