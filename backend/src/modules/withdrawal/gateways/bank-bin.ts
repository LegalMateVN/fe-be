// The six-digit Napas BIN of each bank in the frontend's bank list
// (frontend/lib/withdrawal.ts), which is what PayOS wants as `toBin` — it
// does not take short codes like 'VCB'.
//
// Taken from the VietQR bank directory (api.vietqr.io/v2/banks). Two of our
// codes differ from VietQR's own ('CTG' is 'ICB' there, 'VARB' is 'VBA'),
// which is exactly why the mapping is kept here by BIN rather than assumed
// to match. A code with no BIN simply cannot be paid automatically; the
// admin transfers it by hand as before.
export const BANK_BINS: Record<string, string> = {
  VCB: '970436', // Vietcombank
  TCB: '970407', // Techcombank
  MB: '970422', // MB Bank
  VPB: '970432', // VPBank
  ACB: '970416', // ACB
  BIDV: '970418', // BIDV
  CTG: '970415', // VietinBank
  VARB: '970405', // Agribank
  TPB: '970423', // TPBank
  STB: '970403', // Sacombank
  HDB: '970437', // HDBank
  SHB: '970443', // SHB
  VIB: '970441', // VIB
  MSB: '970426', // MSB
  OCB: '970448', // OCB
};

export function bankBin(bankCode: string): string | null {
  return BANK_BINS[bankCode.trim().toUpperCase()] ?? null;
}
