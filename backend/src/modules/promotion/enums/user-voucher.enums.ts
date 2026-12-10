// Values mirror the Postgres enums created in UserVouchers1700000000072
// (accountant-voucher.md § B3, V2).

// available → used when spent on a consultation (V3), and back to
// available if that consultation is refunded while the campaign still runs;
// available → expired once the campaign is over.
export enum UserVoucherStatus {
  AVAILABLE = 'available',
  USED = 'used',
  EXPIRED = 'expired',
}

export enum UserVoucherSource {
  // The client typed in the campaign's code.
  CODE = 'code',
  // The admin handed it out (§ B4 step 3).
  GRANTED = 'granted',
}

// Who the admin hands a campaign's voucher to.
export enum VoucherAudience {
  // Every client account.
  ALL = 'all',
  // Client accounts made on or after a date.
  REGISTERED_SINCE = 'registered_since',
  // Clients who never hired a lawyer.
  NEVER_HIRED = 'never_hired',
  // A list of client e-mail addresses.
  EMAILS = 'emails',
}
