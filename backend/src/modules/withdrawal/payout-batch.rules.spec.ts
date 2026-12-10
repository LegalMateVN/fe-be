import { WithdrawalStatus } from './enums/withdrawal.enums';
import {
  maskAccountNumber,
  payoutBatchCode,
  payoutBatchCodePrefix,
  PayoutCandidate,
  selectForPayout,
} from './payout-batch.rules';
import { payoutDescription, withdrawalCode } from './withdrawal.rules';

function candidate(
  id: number,
  overrides: Partial<PayoutCandidate> = {},
): PayoutCandidate {
  return {
    id,
    status: WithdrawalStatus.PENDING,
    amount: 100_000,
    feeAmount: 0,
    bankSupported: true,
    ...overrides,
  };
}

describe('selectForPayout', () => {
  it('keeps the waiting requests PayOS can pay, in the order ticked', () => {
    const selection = selectForPayout(
      [3, 1, 2],
      [candidate(1), candidate(2, { amount: 250_000 }), candidate(3)],
    );
    expect(selection.eligible.map((r) => r.id)).toEqual([3, 1, 2]);
    expect(selection.skipped).toEqual([]);
    expect(selection.totalAmount).toBe(450_000);
  });

  it('says why each left-out request is left out', () => {
    const selection = selectForPayout(
      [1, 2, 3, 4],
      [
        candidate(1),
        candidate(2, { status: WithdrawalStatus.PROCESSING }),
        candidate(3, { bankSupported: false }),
      ],
    );
    expect(selection.eligible.map((r) => r.id)).toEqual([1]);
    expect(selection.skipped.map(({ id, reason }) => ({ id, reason }))).toEqual(
      [
        { id: 2, reason: 'notPending' },
        { id: 3, reason: 'bankUnsupported' },
        { id: 4, reason: 'notFound' },
      ],
    );
    expect(selection.skipped[2].request).toBeNull();
  });

  it('counts the withdrawal fee in what the PayOS wallet must hold', () => {
    const selection = selectForPayout(
      [1],
      [candidate(1, { amount: 100_000, feeAmount: 2_000 })],
    );
    expect(selection.totalAmount).toBe(102_000);
  });

  it('takes a request ticked twice once', () => {
    const selection = selectForPayout([1, 1], [candidate(1)]);
    expect(selection.eligible).toHaveLength(1);
    expect(selection.totalAmount).toBe(100_000);
  });
});

describe('payoutBatchCode', () => {
  it('names the Vietnam day and the place in it', () => {
    // 2026-12-10 09:00 in Vietnam.
    expect(payoutBatchCode(new Date('2026-12-10T02:00:00Z'), 1)).toBe(
      'LMB261210-01',
    );
    expect(payoutBatchCode(new Date('2026-12-10T02:00:00Z'), 123)).toBe(
      'LMB261210-123',
    );
  });

  it('puts late UTC evening on the next Vietnam day', () => {
    // 2026-12-10 18:30Z is already 2026-12-11 01:30 in Vietnam.
    expect(payoutBatchCode(new Date('2026-12-10T18:30:00Z'), 2)).toBe(
      'LMB261211-02',
    );
  });

  it('shares its prefix with every code of the same day', () => {
    const now = new Date('2026-12-10T02:00:00Z');
    expect(payoutBatchCodePrefix(now)).toBe('LMB261210-');
    expect(payoutBatchCode(now, 7).startsWith(payoutBatchCodePrefix(now))).toBe(
      true,
    );
  });
});

describe('maskAccountNumber', () => {
  it('hides the middle of an account number', () => {
    expect(maskAccountNumber('0123456789')).toBe('012****789');
    expect(maskAccountNumber('12345678')).toBe('12****78');
  });

  it('leaves a very short number as it is', () => {
    expect(maskAccountNumber('1234')).toBe('1234');
  });
});

describe('withdrawal codes', () => {
  it('uses the same LMW code as the reference and in the transfer note', () => {
    expect(withdrawalCode(123)).toBe('LMW123');
    expect(payoutDescription(123)).toBe('LMW123 LEGALMATEVN');
  });

  it('keeps the transfer note plain ASCII', () => {
    expect(payoutDescription(98765)).toMatch(/^[A-Z0-9 ]+$/);
  });
});
