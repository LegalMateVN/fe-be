import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { WithdrawalService } from './withdrawal.service';

// Asks PayOS what happened to the payouts that are still out (§3.3, "Chi
// hộ tự động").
//
// PayOS has no webhook for Chi hộ, so this polling pass is the only way a
// `processing` request ever resolves — including the ones where sending
// itself was cut off, which is exactly why the request is marked before
// the call rather than after.
@Injectable()
export class PayoutReconcileService {
  private readonly logger = new Logger(PayoutReconcileService.name);
  private isRunning = false;

  constructor(private readonly withdrawals: WithdrawalService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async run(): Promise<void> {
    // A slow pass must not overlap the next one: two answers for the same
    // payout arriving together is the one race worth avoiding here.
    if (this.isRunning) return;
    this.isRunning = true;
    try {
      await this.withdrawals.reconcilePayouts();
    } catch (error) {
      this.logger.error(`Payout reconcile failed: ${String(error)}`);
    } finally {
      this.isRunning = false;
    }
  }
}
