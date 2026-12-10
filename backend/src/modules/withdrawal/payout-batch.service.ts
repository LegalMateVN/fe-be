import {
  BadRequestException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Paginated, PageOptionsDto, paginate } from 'src/common/pagination';
import { t } from 'src/i18n/messages';
import { DataSource, EntityManager, In, Repository } from 'typeorm';
import { AuditLogService } from '../audit-log/audit-log.service';
import {
  AuditAction,
  AuditTargetType,
} from '../audit-log/enums/audit-log.enums';
import { formatVnd } from '../invoice/invoice-format';
import { User } from '../user/entities/user.entity';
import { PayoutBatch } from './entities/payout-batch.entity';
import { WithdrawalRequest } from './entities/withdrawal-request.entity';
import {
  PayoutBatchStatus,
  PayoutMethod,
  WithdrawalStatus,
} from './enums/withdrawal.enums';
import { bankBin } from './gateways/bank-bin';
import { PAYOUT_GATEWAY } from './gateways/payout-gateway';
// Type-only: a decorated constructor signature may not import its types
// as values while isolatedModules and emitDecoratorMetadata are on.
import type { PayoutGateway } from './gateways/payout-gateway';
import {
  payoutBatchCode,
  payoutBatchCodePrefix,
  PayoutCandidate,
  selectForPayout,
} from './payout-batch.rules';
import {
  payoutStatementFileName,
  PayoutStatementData,
  renderPayoutStatementPdf,
} from './payout-statement-pdf';
import {
  AdminWithdrawalResponse,
  PayoutBatchDetailResponse,
  PayoutBatchPreview,
  PayoutBatchResponse,
  PayoutBatchResult,
  PayoutResultOutcome,
  toAdminWithdrawalResponse,
  toPayoutBatchResponse,
} from './withdrawal.mapper';
import { payoutDescription, withdrawalCode } from './withdrawal.rules';
import { WithdrawalService } from './withdrawal.service';

type Candidate = PayoutCandidate & { request: WithdrawalRequest };

// Paying several withdrawals at once (accountant-voucher.md § A4.1, A4.4).
//
// "Pay them all through PayOS" does not use PayOS's own batch payouts: those
// carry their own approval state and would need a second reconcile path.
// Each request goes through WithdrawalService.sendPayout one after another
// instead, with its own transaction and idempotency key, so a request that
// fails never holds up the others and a double click can never pay one
// twice (the row lock in preparePayout lets only one attempt through).
@Injectable()
export class PayoutBatchService {
  private readonly logger = new Logger(PayoutBatchService.name);

  constructor(
    @InjectRepository(WithdrawalRequest)
    private readonly requests: Repository<WithdrawalRequest>,
    @InjectRepository(PayoutBatch)
    private readonly batches: Repository<PayoutBatch>,
    @InjectDataSource()
    private readonly dataSource: DataSource,
    private readonly withdrawals: WithdrawalService,
    private readonly auditLog: AuditLogService,
    @Inject(PAYOUT_GATEWAY) private readonly payouts: PayoutGateway,
  ) {}

  // What sending would do: which requests go, which are left out and why,
  // and whether the PayOS wallet covers them — for the confirmation dialog.
  async preview(ids: number[]): Promise<PayoutBatchPreview> {
    const selection = await this.select(ids);
    const payosBalance = this.payouts.isConfigured()
      ? await this.payouts.availableBalance()
      : null;
    return {
      eligible: selection.eligible.map((c) =>
        toAdminWithdrawalResponse(c.request),
      ),
      skipped: selection.skipped.map((skipped) => ({
        id: skipped.id,
        code: withdrawalCode(skipped.id),
        reason: skipped.reason,
        request: skipped.request
          ? toAdminWithdrawalResponse(skipped.request.request)
          : null,
      })),
      totalAmount: selection.totalAmount,
      payosBalance,
      balanceEnough:
        payosBalance === null || payosBalance >= selection.totalAmount,
    };
  }

  // Sends every eligible request to PayOS, one after another. Nothing is
  // sent unless the PayOS wallet covers all of them: half a batch paid is
  // harder to follow than none.
  async sendPayouts(
    ids: number[],
    accountantId: number,
  ): Promise<PayoutBatchResult> {
    if (!this.payouts.isConfigured()) {
      throw new BadRequestException(t('withdrawal.payoutNotConfigured'));
    }
    const selection = await this.select(ids);
    if (selection.eligible.length === 0) {
      throw new BadRequestException(t('withdrawal.batchNothingToSend'));
    }
    const balance = await this.payouts.availableBalance();
    if (balance !== null && balance < selection.totalAmount) {
      throw new BadRequestException(
        t('withdrawal.batchBalanceTooLow', {
          balance: `${formatVnd(balance)}đ`,
          needed: `${formatVnd(selection.totalAmount)}đ`,
        }),
      );
    }

    const batch = await this.createPayosBatch(accountantId, selection);
    const results: PayoutBatchResult['results'] = selection.skipped.map(
      (skipped) => ({
        id: skipped.id,
        code: withdrawalCode(skipped.id),
        outcome: 'skipped' as const,
        reason: t(
          skipped.reason === 'notFound'
            ? 'withdrawal.notFound'
            : skipped.reason === 'notPending'
              ? 'withdrawal.notPending'
              : 'withdrawal.payoutBankUnsupported',
        ),
        request: skipped.request
          ? toAdminWithdrawalResponse(skipped.request.request)
          : null,
      }),
    );

    let itemCount = 0;
    let totalAmount = 0;
    for (const { request } of selection.eligible) {
      let sent: AdminWithdrawalResponse | null = null;
      let failure: string | null = null;
      try {
        sent = await this.withdrawals.sendPayout(request.id, accountantId, {
          batchId: batch.id,
          balanceChecked: true,
        });
      } catch (error) {
        // Most often it stopped waiting in between (paid by hand, refused,
        // cancelled by its owner). Whatever it was, the row says whether it
        // got as far as PayOS.
        failure = error instanceof Error ? error.message : String(error);
        const current = await this.requests.findOne({
          where: { id: request.id },
          relations: { user: true, payoutBatch: true },
        });
        if (current?.payoutBatchId === batch.id) {
          sent = toAdminWithdrawalResponse(current);
        } else {
          this.logger.warn(
            `Batch ${batch.code}: withdrawal ${request.id} not sent: ${failure}`,
          );
        }
      }
      if (sent && sent.payoutBatchId === batch.id) {
        itemCount += 1;
        totalAmount += sent.amount + sent.feeAmount;
        const outcome = sentOutcome(sent);
        results.push({
          id: sent.id,
          code: sent.code,
          outcome,
          reason: outcome === 'refused' ? sent.payoutError : null,
          request: sent,
        });
      } else {
        results.push({
          id: request.id,
          code: withdrawalCode(request.id),
          outcome: 'skipped',
          reason: failure,
          request: sent ?? toAdminWithdrawalResponse(request),
        });
      }
    }

    // What actually went to PayOS. A batch where nothing did (every request
    // was taken in the meantime) is kept, cancelled, so its code is not
    // handed out twice.
    await this.batches.update(batch.id, {
      itemCount,
      totalAmount,
      ...(itemCount === 0 ? { status: PayoutBatchStatus.CANCELLED } : {}),
    });
    this.logger.log(
      `Batch ${batch.code} sent to PayOS by user id=${accountantId}: ${itemCount} request(s), ${totalAmount}`,
    );
    return {
      batch: await this.findBatchOrThrow(batch.id).then(toPayoutBatchResponse),
      results,
    };
  }

  async findAll(
    pageOptions: PageOptionsDto,
  ): Promise<Paginated<PayoutBatchResponse>> {
    const qb = this.batches
      .createQueryBuilder('batch')
      .innerJoinAndSelect('batch.createdBy', 'createdBy')
      .orderBy('batch.createdAt', 'DESC')
      .addOrderBy('batch.id', 'DESC');
    const { items, meta } = await paginate(qb, pageOptions);
    return { items: items.map(toPayoutBatchResponse), meta };
  }

  async findOne(id: number): Promise<PayoutBatchDetailResponse> {
    const batch = await this.findBatchOrThrow(id);
    const items = await this.batchItems(id);
    return {
      ...toPayoutBatchResponse(batch),
      items: items.map(toAdminWithdrawalResponse),
    };
  }

  // The statement for a whole batch (§ A4.4).
  async batchStatement(
    id: number,
    printedById: number,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const batch = await this.findBatchOrThrow(id);
    const items = await this.batchItems(id);
    const statement = await this.statement({
      code: batch.code,
      isBatch: true,
      method: batch.method,
      createdAt: batch.createdAt,
      printedAt: new Date(),
      preparedBy: batch.createdBy?.name ?? '',
      rows: items.map(statementRow),
    });
    // Only once the PDF exists; every open or download is a print.
    await this.auditLog.record(this.dataSource.manager, {
      actor: printedById,
      action: AuditAction.PAYOUT_BATCH_STATEMENT_PRINTED,
      targetType: AuditTargetType.PAYOUT_BATCH,
      targetId: batch.id,
      batchId: batch.id,
      data: {
        code: batch.code,
        itemCount: items.length,
        totalAmount: items.reduce((sum, item) => sum + item.amount, 0),
      },
    });
    return statement;
  }

  // The statement for one request, paid on its own or about to be.
  async requestStatement(
    id: number,
    printedById: number,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    const request = await this.requests.findOne({ where: { id } });
    if (!request) throw new NotFoundException(t('withdrawal.notFound'));
    const handler = request.processedById
      ? await this.dataSource.manager.getRepository(User).findOne({
          where: { id: request.processedById },
          select: ['id', 'name'],
        })
      : null;
    const statement = await this.statement({
      code: withdrawalCode(request.id),
      isBatch: false,
      method: request.payoutMethod,
      createdAt: request.createdAt,
      printedAt: new Date(),
      preparedBy: handler?.name ?? '',
      rows: [statementRow(request)],
    });
    await this.auditLog.record(this.dataSource.manager, {
      actor: printedById,
      action: AuditAction.WITHDRAWAL_STATEMENT_PRINTED,
      targetType: AuditTargetType.WITHDRAWAL,
      targetId: request.id,
      batchId: request.payoutBatchId,
      data: { amount: request.amount, status: request.status },
    });
    return statement;
  }

  private async statement(
    data: PayoutStatementData,
  ): Promise<{ buffer: Buffer; fileName: string }> {
    return {
      buffer: await renderPayoutStatementPdf(data),
      fileName: payoutStatementFileName(data.code),
    };
  }

  // The ticked requests, looked up fresh: the accountant's list may be
  // stale by now.
  private async select(ids: number[]) {
    const unique = [...new Set(ids)];
    const found = unique.length
      ? await this.requests.find({
          where: { id: In(unique) },
          relations: { user: true, payoutBatch: true },
        })
      : [];
    return selectForPayout<Candidate>(
      unique,
      found.map((request) => ({
        id: request.id,
        status: request.status,
        amount: request.amount,
        feeAmount: request.feeAmount,
        bankSupported: bankBin(request.bankSnapshot.bankCode) !== null,
        request,
      })),
    );
  }

  // A PayOS batch is confirmed when it is made: there is nothing left for
  // anyone to confirm, each request follows PayOS's answer from here.
  private async createPayosBatch(
    accountantId: number,
    selection: { eligible: Candidate[]; totalAmount: number },
  ): Promise<PayoutBatch> {
    return this.dataSource.transaction(async (manager) => {
      const now = new Date();
      const code = await nextBatchCode(manager, now);
      const batch = await manager.save(
        manager.create(PayoutBatch, {
          code,
          method: PayoutMethod.PAYOS,
          status: PayoutBatchStatus.CONFIRMED,
          createdById: accountantId,
          confirmedById: accountantId,
          confirmedAt: now,
        }),
      );
      // What the accountant asked to send; each request then logs its own
      // `withdrawal.payout_sent` with this batch id.
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.PAYOUT_BATCH_CREATED,
        targetType: AuditTargetType.PAYOUT_BATCH,
        targetId: batch.id,
        batchId: batch.id,
        data: {
          code,
          method: PayoutMethod.PAYOS,
          withdrawalIds: selection.eligible.map((c) => c.id),
          totalAmount: selection.totalAmount,
        },
      });
      return batch;
    });
  }

  private async findBatchOrThrow(id: number): Promise<PayoutBatch> {
    const batch = await this.batches.findOne({
      where: { id },
      relations: { createdBy: true },
    });
    if (!batch) throw new NotFoundException(t('payoutBatch.notFound'));
    return batch;
  }

  private batchItems(batchId: number): Promise<WithdrawalRequest[]> {
    return this.requests.find({
      where: { payoutBatchId: batchId },
      relations: { user: true, payoutBatch: true },
      order: { id: 'ASC' },
    });
  }
}

// The next LMB<day>-<nn> of today. Under a transaction-wide advisory lock,
// so two batches made at the same moment never draw the same number (the
// unique index would refuse the second anyway).
async function nextBatchCode(
  manager: EntityManager,
  now: Date,
): Promise<string> {
  await manager.query(
    `SELECT pg_advisory_xact_lock(hashtext('PayoutBatches.code'))`,
  );
  const prefix = payoutBatchCodePrefix(now);
  const rows: { max: number | null }[] = await manager.query(
    `SELECT MAX(split_part("code", '-', 2)::integer) AS "max"
       FROM "PayoutBatches" WHERE "code" LIKE $1`,
    [`${prefix}%`],
  );
  return payoutBatchCode(now, Number(rows[0]?.max ?? 0) + 1);
}

// How a request that reached PayOS came out of its call.
function sentOutcome(request: AdminWithdrawalResponse): PayoutResultOutcome {
  if (request.status === WithdrawalStatus.PAID) return 'paid';
  if (request.status === WithdrawalStatus.PENDING) return 'refused';
  return 'processing';
}

function statementRow(request: WithdrawalRequest) {
  return {
    code: withdrawalCode(request.id),
    recipient: request.bankSnapshot.accountHolderName,
    bankName: request.bankSnapshot.bankName,
    accountNumber: request.bankSnapshot.accountNumber,
    amount: request.amount,
    transferNote: payoutDescription(request.id),
    status: request.status,
  };
}
