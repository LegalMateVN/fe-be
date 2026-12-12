// VietQR (NAPAS 247 "chuyển nhanh đến tài khoản") payloads for the manual
// payout batch (accountant-voucher.md § A4.2): scanned with any Vietnamese
// banking app, the account, amount and transfer note fill themselves in.
//
// Built here, not by an outside QR service, so account numbers never leave
// the server. The format is EMVCo merchant-presented QR: a list of
// ID-length-value fields, ending with a CRC-16/CCITT-FALSE of everything
// before it. Pure, so it is unit-tested directly (vietqr.spec.ts).
import { toString as qrToSvg } from 'qrcode';

export interface VietQrTransfer {
  // The receiving bank's 6-digit NAPAS BIN (gateways/bank-bin.ts).
  bankBin: string;
  accountNumber: string;
  // VND, a whole number.
  amount: number;
  // LMW<id> LEGALMATEVN: ASCII, so every bank keeps it as is.
  note: string;
}

// NAPAS's application id, and its service code for a transfer to an
// account number (as opposed to a card).
const NAPAS_GUID = 'A000000727';
const TO_ACCOUNT = 'QRIBFTTA';

function field(id: string, value: string): string {
  if (value.length > 99) {
    throw new RangeError(`VietQR field ${id} is longer than 99 characters`);
  }
  return `${id}${String(value.length).padStart(2, '0')}${value}`;
}

// CRC-16/CCITT-FALSE: polynomial 0x1021, starting at 0xFFFF, no reflection,
// as EMVCo asks; four upper-case hex digits.
export function crc16(text: string): string {
  let crc = 0xffff;
  for (const byte of Buffer.from(text, 'utf8')) {
    crc ^= byte << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

// The text a VietQR code carries for one transfer.
export function vietQrPayload(transfer: VietQrTransfer): string {
  if (!/^\d{6}$/.test(transfer.bankBin)) {
    throw new RangeError('VietQR needs a 6-digit bank BIN');
  }
  if (!Number.isInteger(transfer.amount) || transfer.amount <= 0) {
    throw new RangeError('VietQR needs a positive whole amount');
  }
  const beneficiary = field(
    '01',
    field('00', transfer.bankBin) + field('01', transfer.accountNumber.trim()),
  );
  const body = [
    field('00', '01'), // payload format
    field('01', '12'), // dynamic: this amount, this note
    field(
      '38',
      field('00', NAPAS_GUID) + beneficiary + field('02', TO_ACCOUNT),
    ),
    field('53', '704'), // VND
    field('54', String(transfer.amount)),
    field('58', 'VN'),
    field('62', field('08', transfer.note)),
  ].join('');
  const withCrcHeader = `${body}6304`;
  return `${withCrcHeader}${crc16(withCrcHeader)}`;
}

// The code as an SVG the page shows inline (no image request, nothing
// cached by a CDN).
export function vietQrSvg(payload: string): Promise<string> {
  return qrToSvg(payload, {
    type: 'svg',
    errorCorrectionLevel: 'M',
    margin: 2,
  });
}
