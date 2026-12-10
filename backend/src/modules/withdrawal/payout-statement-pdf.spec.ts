import { PayoutMethod, WithdrawalStatus } from './enums/withdrawal.enums';
import {
  payoutStatementDocument,
  payoutStatementFileName,
  PayoutStatementData,
} from './payout-statement-pdf';

const data: PayoutStatementData = {
  code: 'LMB261210-01',
  isBatch: true,
  method: PayoutMethod.PAYOS,
  createdAt: new Date('2026-12-10T02:00:00Z'),
  printedAt: new Date('2026-12-10T07:05:00Z'),
  preparedBy: 'Nguyễn Văn Kế Toán',
  rows: [
    {
      code: 'LMW12',
      recipient: 'NGUYEN VAN A',
      bankName: 'Vietcombank',
      accountNumber: '0123456789',
      amount: 1_250_000,
      transferNote: 'LMW12 LEGALMATEVN',
      status: WithdrawalStatus.PROCESSING,
    },
    {
      code: 'LMW15',
      recipient: 'TRAN THI B',
      bankName: 'Techcombank',
      accountNumber: '19031234567890',
      amount: 750_000,
      transferNote: 'LMW15 LEGALMATEVN',
      status: WithdrawalStatus.PAID,
    },
  ],
};

// Every string the document would print, in order.
function texts(node: unknown): string[] {
  if (typeof node === 'string') return [node];
  if (Array.isArray(node)) return node.flatMap(texts);
  if (node && typeof node === 'object') {
    return Object.entries(node).flatMap(([key, value]) =>
      ['text', 'stack', 'columns', 'table', 'body', 'content'].includes(key)
        ? texts(value)
        : [],
    );
  }
  return [];
}

describe('payoutStatementDocument', () => {
  const printed = texts(payoutStatementDocument(data).content).join('\n');

  it('names the batch, its method and its requests', () => {
    expect(printed).toContain('BẢNG KÊ CHI TIỀN RÚT VÍ');
    expect(printed).toContain('LMB261210-01');
    expect(printed).toContain('Chi hộ qua PayOS');
    expect(printed).toContain('LMW12');
    expect(printed).toContain('LMW15 LEGALMATEVN');
    expect(printed).toContain('Đang chi');
    expect(printed).toContain('Đã chi');
  });

  it('hides the middle of every account number', () => {
    expect(printed).toContain('012****789');
    expect(printed).toContain('190********890');
    expect(printed).not.toContain('0123456789');
  });

  it('gives the total in figures and in words', () => {
    expect(printed).toContain('2.000.000');
    expect(printed).toMatch(/Hai triệu đồng/i);
  });

  it('leaves room for the accountant and the admin to sign', () => {
    expect(printed).toContain('Người lập (Kế toán)');
    expect(printed).toContain('Người duyệt (Admin)');
    expect(printed).toContain('Nguyễn Văn Kế Toán');
  });

  it('says when a single request has not been paid out yet', () => {
    const single = texts(
      payoutStatementDocument({
        ...data,
        code: 'LMW12',
        isBatch: false,
        method: null,
        rows: [data.rows[0]],
      }).content,
    ).join('\n');
    expect(single).toContain('Mã lệnh');
    expect(single).toContain('Chưa chi');
  });

  it('names the file after the code', () => {
    expect(payoutStatementFileName('LMB261210-01')).toBe(
      'bang-ke-chi-LMB261210-01.pdf',
    );
  });
});
