import {
  ConsultationStatus,
  SettlementStatus,
} from '../consultation/enums/consultation.enums';
import { canDispute, canReport } from './report.rules';

describe('canReport', () => {
  it('is open once the lawyer had something to do with the request', () => {
    for (const status of [
      ConsultationStatus.CONFIRMED,
      ConsultationStatus.IN_PROGRESS,
      ConsultationStatus.COMPLETED,
      ConsultationStatus.DISPUTED,
      ConsultationStatus.REJECTED,
      ConsultationStatus.CANCELLED,
    ]) {
      expect(canReport(status)).toBe(true);
    }
  });

  it('is closed while waiting, or when nobody answered', () => {
    expect(canReport(ConsultationStatus.REQUESTED)).toBe(false);
    expect(canReport(ConsultationStatus.EXPIRED)).toBe(false);
  });
});

describe('canDispute', () => {
  const settleAt = new Date('2026-10-30T03:00:00Z');
  const released = {
    status: ConsultationStatus.COMPLETED,
    settlementStatus: SettlementStatus.RELEASED,
    settleAt,
  };

  it('is open until the earning is settled', () => {
    expect(canDispute(released, new Date('2026-10-30T02:59:59Z'))).toBe(true);
    expect(canDispute(released, settleAt)).toBe(false);
  });

  it('needs a completed consultation whose earning was released', () => {
    const before = new Date('2026-10-28T00:00:00Z');
    expect(
      canDispute(
        { ...released, settlementStatus: SettlementStatus.SETTLED },
        before,
      ),
    ).toBe(false);
    expect(
      canDispute({ ...released, status: ConsultationStatus.DISPUTED }, before),
    ).toBe(false);
    expect(
      canDispute(
        { ...released, status: ConsultationStatus.IN_PROGRESS, settleAt: null },
        before,
      ),
    ).toBe(false);
  });
});
