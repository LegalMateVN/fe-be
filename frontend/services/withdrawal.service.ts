import { apiClient, type ApiEnvelope } from "./api-client";
import type { PageQueryParams, PaginatedResponse } from "@/types/pagination";
import type {
  AdminWithdrawal,
  BankAccount,
  BankAccountPayload,
  ManualBatchLine,
  ManualBatchResult,
  PayoutBatch,
  PayoutBatchDetail,
  PayoutBatchPreview,
  PayoutBatchResult,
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

// ── Several at once (accountant-voucher.md § A4) ─────────────────────────

// Which of these would go to PayOS, which are left out and why, and whether
// the PayOS wallet covers them. Moves nothing.
export async function previewPayouts(
  ids: number[],
): Promise<PayoutBatchPreview> {
  const response = await apiClient.post<ApiEnvelope<PayoutBatchPreview>>(
    "/admin/withdrawals/payouts/preview",
    { ids },
  );
  return response.data.data;
}

// Sends each one to PayOS in turn, as one batch. Nothing is sent when the
// PayOS wallet does not cover them all.
export async function sendPayouts(ids: number[]): Promise<PayoutBatchResult> {
  const response = await apiClient.post<ApiEnvelope<PayoutBatchResult>>(
    "/admin/withdrawals/payouts",
    { ids },
  );
  return response.data.data;
}

// Takes the ticked requests out of the queue into a new open batch paid by
// hand at the bank (§ A4.2).
export async function createManualBatch(
  ids: number[],
): Promise<ManualBatchResult> {
  const response = await apiClient.post<ApiEnvelope<ManualBatchResult>>(
    "/admin/payout-batches/manual",
    { ids },
  );
  return response.data.data;
}

// Settles lines of a manual batch: transferred, or failed with a reason.
export async function confirmManualBatch(
  id: number,
  payload: { bankReference?: string; lines: ManualBatchLine[] },
): Promise<PayoutBatchDetail> {
  const response = await apiClient.post<ApiEnvelope<PayoutBatchDetail>>(
    `/admin/payout-batches/${id}/confirm`,
    payload,
  );
  return response.data.data;
}

// Nothing was transferred: every line goes back to the queue.
export async function cancelManualBatch(
  id: number,
): Promise<PayoutBatchDetail> {
  const response = await apiClient.post<ApiEnvelope<PayoutBatchDetail>>(
    `/admin/payout-batches/${id}/cancel`,
  );
  return response.data.data;
}

export async function getPayoutBatches(
  params: PageQueryParams,
): Promise<PaginatedResponse<PayoutBatch>> {
  const response = await apiClient.get<ApiEnvelope<PayoutBatch[]>>(
    "/admin/payout-batches",
    { params },
  );
  return { items: response.data.data, meta: response.data.meta! };
}

export async function getPayoutBatch(id: number): Promise<PayoutBatchDetail> {
  const response = await apiClient.get<ApiEnvelope<PayoutBatchDetail>>(
    `/admin/payout-batches/${id}`,
  );
  return response.data.data;
}

// The statement the admin signs (§ A4.4), saved as a PDF. Fetched with the
// session's token, which a plain link could not send.
export async function downloadPayoutStatement(
  target: { batchId: number } | { withdrawalId: number },
  fileName: string,
): Promise<void> {
  const url =
    "batchId" in target
      ? `/admin/payout-batches/${target.batchId}/statement`
      : `/admin/withdrawals/${target.withdrawalId}/statement`;
  const response = await apiClient.get<Blob>(url, {
    params: { download: 1 },
    responseType: "blob",
  });
  const href = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 60_000);
}
