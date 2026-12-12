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
import { NotificationType } from '../notification/enums/notification-type.enum';
import { NotificationService } from '../notification/notification.service';
import { User } from '../user/entities/user.entity';
import { WalletService } from '../wallet/wallet.service';
import { ConfirmManualBatchDto } from './dto/withdrawal.dto';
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
  countsTowardsBatch,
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
  ManualBatchResult,
  PayoutBatchDetailResponse,
  PayoutBatchPreview,
  PayoutBatchResponse,
  PayoutBatchResult,
  PayoutQrCode,
  PayoutResultOutcome,
  PayoutTotals,
  toAdminWithdrawalResponse,
  toPayoutBatchResponse,
} from './withdrawal.mapper';
import { payoutDescription, withdrawalCode } from './withdrawal.rules';
import { WithdrawalService } from './withdrawal.service';
import { vietQrPayload, vietQrSvg } from './vietqr';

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
    private readonly wallets: WalletService,
    private readonly notifications: NotificationService,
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
      batch: await this.batchResponse(batch.id),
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
    const totals = await this.payoutTotals(items.map((batch) => batch.id));
    return {
      items: items.map((batch) =>
        toPayoutBatchResponse(batch, totals.get(batch.id) ?? NO_PAYOUT),
      ),
      meta,
    };
  }

  async findOne(id: number): Promise<PayoutBatchDetailResponse> {
    const batch = await this.findBatchOrThrow(id);
    const items = await this.batchItems(id);
    return {
      ...toPayoutBatchResponse(batch, payoutTotalsOf(items)),
      items: items.map(toAdminWithdrawalResponse),
      qrCodes: await this.qrCodes(batch, items),
    };
  }

  // ── Paid by hand, as one batch (§ A4.2) ───────────────────────────────

  // Takes the ticked requests out of the queue for the accountant to pay
  // at the bank: `processing`, `manual`, in a new open batch. From here the
  // owner can no longer cancel them, nobody can pay them a second way, and
  // the PayOS reconcile pass leaves them alone. All in one transaction:
  // the batch holds exactly what was still waiting when it was made.
  async createManualBatch(
    ids: number[],
    accountantId: number,
  ): Promise<ManualBatchResult> {
    const unique = [...new Set(ids)];
    const { batchId, skipped } = await this.dataSource.transaction(
      async (manager) => {
        const now = new Date();
        // First, so two batches made at once queue up here rather than
        // over each other's rows.
        const code = await nextBatchCode(manager, now);
        const locked = unique.length
          ? await manager
              .createQueryBuilder(WithdrawalRequest, 'request')
              .setLock('pessimistic_write')
              .where('request.id IN (:...ids)', { ids: unique })
              .orderBy('request.id', 'ASC')
              .getMany()
          : [];
        // Any bank will do: the accountant transfers it themselves.
        const selection = selectForPayout(
          unique,
          locked.map((request) => ({
            id: request.id,
            status: request.status,
            amount: request.amount,
            feeAmount: request.feeAmount,
            bankSupported: true,
            request,
          })),
        );
        if (selection.eligible.length === 0) {
          throw new BadRequestException(t('payoutBatch.nothingToBatch'));
        }
        const batch = await manager.save(
          manager.create(PayoutBatch, {
            code,
            method: PayoutMethod.MANUAL,
            status: PayoutBatchStatus.OPEN,
            itemCount: selection.eligible.length,
            totalAmount: selection.totalAmount,
            createdById: accountantId,
          }),
        );
        await this.auditLog.record(manager, {
          actor: accountantId,
          action: AuditAction.PAYOUT_BATCH_CREATED,
          targetType: AuditTargetType.PAYOUT_BATCH,
          targetId: batch.id,
          batchId: batch.id,
          data: {
            code,
            method: PayoutMethod.MANUAL,
            withdrawalIds: selection.eligible.map((c) => c.id),
            totalAmount: selection.totalAmount,
          },
        });
        for (const { request } of selection.eligible) {
          Object.assign(request, {
            status: WithdrawalStatus.PROCESSING,
            payoutMethod: PayoutMethod.MANUAL,
            payoutBatchId: batch.id,
            payoutSentAt: now,
            payoutError: null,
            processedById: accountantId,
          });
          await manager.save(request);
          await this.auditLog.record(manager, {
            actor: accountantId,
            action: AuditAction.WITHDRAWAL_BATCHED_MANUAL,
            targetType: AuditTargetType.WITHDRAWAL,
            targetId: request.id,
            batchId: batch.id,
            data: {
              amount: request.amount,
              from: WithdrawalStatus.PENDING,
              to: WithdrawalStatus.PROCESSING,
              code,
              transferNote: payoutDescription(request.id),
            },
          });
        }
        return {
          batchId: batch.id,
          skipped: selection.skipped.map((skip) => ({
            id: skip.id,
            code: withdrawalCode(skip.id),
            reason: skip.reason,
            request: null,
          })),
        };
      },
    );
    this.logger.log(
      `Manual batch id=${batchId} made by user id=${accountantId}`,
    );
    return {
      batch: await this.batchResponse(batchId),
      skipped,
    };
  }

  // The accountant settles lines of an open manual batch: transferred
  // (the money leaves ESCROW, the owner is told) or not (back in the queue
  // with the reason). Any number of times, a few lines each, until none is
  // left waiting; then the batch is confirmed. One transaction per call, so
  // a line that cannot be settled stops the whole call and nothing moves.
  async confirmManualBatch(
    batchId: number,
    accountantId: number,
    dto: ConfirmManualBatchDto,
  ): Promise<PayoutBatchDetailResponse> {
    const common = dto.bankReference?.trim() || null;
    await this.dataSource.transaction(async (manager) => {
      const batch = await lockOpenManualBatch(manager, batchId);
      const ids = dto.lines.map((line) => line.id);
      const repeated = ids.find((id, index) => ids.indexOf(id) !== index);
      if (repeated !== undefined) {
        throw new BadRequestException(
          t('payoutBatch.duplicateLine', { code: withdrawalCode(repeated) }),
        );
      }
      const locked = await manager
        .createQueryBuilder(WithdrawalRequest, 'request')
        .setLock('pessimistic_write')
        .where('request.id IN (:...ids)', { ids })
        .orderBy('request.id', 'ASC')
        .getMany();
      const byId = new Map(locked.map((request) => [request.id, request]));
      const now = new Date();

      for (const line of dto.lines) {
        const code = withdrawalCode(line.id);
        const request = byId.get(line.id);
        if (
          !request ||
          request.payoutBatchId !== batch.id ||
          request.status !== WithdrawalStatus.PROCESSING
        ) {
          throw new BadRequestException(
            t('payoutBatch.lineNotInBatch', { code }),
          );
        }
        if (line.outcome === 'paid') {
          const reference = line.bankReference?.trim() || common;
          if (!reference) {
            throw new BadRequestException(
              t('payoutBatch.referenceRequired', { code }),
            );
          }
          await this.wallets.payoutWithdrawal(
            manager,
            {
              withdrawalId: request.id,
              userId: request.userId,
              amount: request.amount,
              feeAmount: request.feeAmount,
            },
            accountantId,
          );
          await this.notifications.create(
            request.userId,
            NotificationType.WITHDRAWAL_PAID,
            { amount: request.amount, reference },
            manager,
          );
          Object.assign(request, {
            status: WithdrawalStatus.PAID,
            payoutReference: reference,
            payoutError: null,
            processedById: accountantId,
            processedAt: now,
          });
          await this.auditLog.record(manager, {
            actor: accountantId,
            action: AuditAction.WITHDRAWAL_PAID_MANUAL,
            targetType: AuditTargetType.WITHDRAWAL,
            targetId: request.id,
            batchId: batch.id,
            data: {
              amount: request.amount,
              feeAmount: request.feeAmount,
              from: WithdrawalStatus.PROCESSING,
              to: WithdrawalStatus.PAID,
              payoutReference: reference,
              code: batch.code,
            },
          });
        } else {
          const reason = line.reason?.trim();
          if (!reason) {
            throw new BadRequestException(
              t('payoutBatch.failReasonRequired', { code }),
            );
          }
          // The money never left ESCROW: the request waits again, in the
          // queue, with the reason. It stays on this batch's list (its
          // latest attempt) until it is paid some other way.
          Object.assign(request, {
            status: WithdrawalStatus.PENDING,
            payoutError: reason,
            processedById: accountantId,
          });
          // The same bells as a payout PayOS refused: the owner, whose
          // request waits again, and the staff following the queue.
          await this.notifications.create(
            request.userId,
            NotificationType.WITHDRAWAL_TRANSFER_FAILED,
            { amount: request.amount, reason },
            manager,
          );
          await this.notifications.notifyFinanceStaff(
            NotificationType.WITHDRAWAL_PAYOUT_FAILED,
            {
              withdrawalId: request.id,
              amount: request.amount,
              name: await ownerName(manager, request.userId),
              reason,
            },
            manager,
          );
          await this.auditLog.record(manager, {
            actor: accountantId,
            action: AuditAction.WITHDRAWAL_MANUAL_FAILED,
            targetType: AuditTargetType.WITHDRAWAL,
            targetId: request.id,
            batchId: batch.id,
            data: {
              amount: request.amount,
              from: WithdrawalStatus.PROCESSING,
              to: WithdrawalStatus.PENDING,
              reason,
              code: batch.code,
            },
          });
        }
        await manager.save(request);
      }

      if (common && !batch.bankReference) batch.bankReference = common;
      const waiting = await manager.count(WithdrawalRequest, {
        where: {
          payoutBatchId: batch.id,
          status: WithdrawalStatus.PROCESSING,
        },
      });
      if (waiting === 0) {
        const items = await manager.find(WithdrawalRequest, {
          where: { payoutBatchId: batch.id },
        });
        const paid = items.filter((i) => i.status === WithdrawalStatus.PAID);
        Object.assign(batch, {
          status: PayoutBatchStatus.CONFIRMED,
          confirmedById: accountantId,
          confirmedAt: now,
        });
        await this.auditLog.record(manager, {
          actor: accountantId,
          action: AuditAction.PAYOUT_BATCH_CONFIRMED,
          targetType: AuditTargetType.PAYOUT_BATCH,
          targetId: batch.id,
          batchId: batch.id,
          data: {
            code: batch.code,
            paidCount: paid.length,
            failedCount: items.length - paid.length,
            totalAmount: paid.reduce((sum, i) => sum + i.amount, 0),
            bankReference: batch.bankReference,
          },
        });
      }
      await manager.save(batch);
    });
    this.logger.log(
      `Manual batch id=${batchId}: ${dto.lines.length} line(s) settled by user id=${accountantId}`,
    );
    return this.findOne(batchId);
  }

  // Nothing was transferred after all: every line goes back in the queue
  // as it was, and the batch is kept, cancelled, so its code is not handed
  // out twice. Only while no line has been settled: once one has, the
  // rest are marked failed one by one instead, so the record says which.
  async cancelManualBatch(
    batchId: number,
    accountantId: number,
  ): Promise<PayoutBatchDetailResponse> {
    await this.dataSource.transaction(async (manager) => {
      const batch = await lockOpenManualBatch(manager, batchId);
      const items = await manager
        .createQueryBuilder(WithdrawalRequest, 'request')
        .setLock('pessimistic_write')
        .where('request.payoutBatchId = :batchId', { batchId })
        .orderBy('request.id', 'ASC')
        .getMany();
      if (items.some((i) => i.status !== WithdrawalStatus.PROCESSING)) {
        throw new BadRequestException(t('payoutBatch.alreadyStarted'));
      }
      for (const request of items) {
        Object.assign(request, {
          status: WithdrawalStatus.PENDING,
          payoutMethod: null,
          payoutBatchId: null,
          payoutSentAt: null,
          processedById: null,
        });
        await manager.save(request);
        await this.auditLog.record(manager, {
          actor: accountantId,
          action: AuditAction.WITHDRAWAL_RETURNED_TO_QUEUE,
          targetType: AuditTargetType.WITHDRAWAL,
          targetId: request.id,
          batchId: batch.id,
          data: {
            amount: request.amount,
            from: WithdrawalStatus.PROCESSING,
            to: WithdrawalStatus.PENDING,
            code: batch.code,
          },
        });
      }
      batch.status = PayoutBatchStatus.CANCELLED;
      await manager.save(batch);
      await this.auditLog.record(manager, {
        actor: accountantId,
        action: AuditAction.PAYOUT_BATCH_CANCELLED,
        targetType: AuditTargetType.PAYOUT_BATCH,
        targetId: batch.id,
        batchId: batch.id,
        data: {
          code: batch.code,
          withdrawalIds: items.map((i) => i.id),
          totalAmount: items.reduce((sum, i) => sum + i.amount, 0),
        },
      });
    });
    this.logger.log(
      `Manual batch id=${batchId} cancelled by user id=${accountantId}`,
    );
    return this.findOne(batchId);
  }

  // One VietQR code per line still waiting in an open manual batch, for
  // the accountant to scan with the bank's app. A bank without a BIN gets
  // none: its line is typed in by hand, from the Excel sheet.
  private async qrCodes(
    batch: PayoutBatch,
    items: WithdrawalRequest[],
  ): Promise<PayoutQrCode[]> {
    if (
      batch.method !== PayoutMethod.MANUAL ||
      batch.status !== PayoutBatchStatus.OPEN
    ) {
      return [];
    }
    const codes: PayoutQrCode[] = [];
    for (const request of items) {
      if (request.status !== WithdrawalStatus.PROCESSING) continue;
      const bin = bankBin(request.bankSnapshot.bankCode);
      if (!bin) continue;
      // A line the code cannot carry (an odd account number) goes without
      // one, typed in from the Excel file, rather than taking the whole
      // batch page down.
      try {
        const payload = vietQrPayload({
          bankBin: bin,
          accountNumber: request.bankSnapshot.accountNumber,
          amount: request.amount,
          note: payoutDescription(request.id),
        });
        codes.push({
          withdrawalId: request.id,
          svg: await vietQrSvg(payload),
        });
      } catch (error) {
        this.logger.warn(
          `No VietQR for withdrawal ${request.id}: ${String(error)}`,
        );
      }
    }
    return codes;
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
      // What the statement adds up: the lines paid or on their way.
      data: {
        code: batch.code,
        itemCount: items.filter((i) => countsTowardsBatch(i.status)).length,
        totalAmount: items
          .filter((i) => countsTowardsBatch(i.status))
          .reduce((sum, item) => sum + item.amount, 0),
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

  private async batchResponse(id: number): Promise<PayoutBatchResponse> {
    const batch = await this.findBatchOrThrow(id);
    return toPayoutBatchResponse(
      batch,
      payoutTotalsOf(await this.batchItems(id)),
    );
  }

  // What each of these batches pays out now, in one query for a page.
  private async payoutTotals(
    batchIds: number[],
  ): Promise<Map<number, PayoutTotals>> {
    if (batchIds.length === 0) return new Map();
    const rows: { batchId: number; count: string; amount: string }[] =
      await this.requests
        .createQueryBuilder('request')
        .select('request.payoutBatchId', 'batchId')
        .addSelect('COUNT(*)', 'count')
        .addSelect(
          'COALESCE(SUM(request.amount + request.feeAmount), 0)',
          'amount',
        )
        .where('request.payoutBatchId IN (:...batchIds)', { batchIds })
        .andWhere('request.status IN (:...statuses)', {
          statuses: COUNTED_STATUSES,
        })
        .groupBy('request.payoutBatchId')
        .getRawMany();
    return new Map(
      rows.map((row) => [
        Number(row.batchId),
        { count: Number(row.count), amount: Number(row.amount) },
      ]),
    );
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

// Who asked to be paid out, for the staff's bell.
async function ownerName(
  manager: EntityManager,
  userId: number,
): Promise<string> {
  const owner = await manager.getRepository(User).findOne({
    where: { id: userId },
    select: ['id', 'name'],
  });
  return owner?.name ?? '';
}

const NO_PAYOUT: PayoutTotals = { count: 0, amount: 0 };

// The statuses countsTowardsBatch keeps, for the page query.
const COUNTED_STATUSES =
  Object.values(WithdrawalStatus).filter(countsTowardsBatch);

function payoutTotalsOf(items: WithdrawalRequest[]): PayoutTotals {
  const counted = items.filter((item) => countsTowardsBatch(item.status));
  return {
    count: counted.length,
    amount: counted.reduce(
      (sum, item) => sum + item.amount + item.feeAmount,
      0,
    ),
  };
}

// The batch row, locked, when it is a manual batch still open: confirming
// and cancelling the same batch at once must take turns.
async function lockOpenManualBatch(
  manager: EntityManager,
  id: number,
): Promise<PayoutBatch> {
  const batch = await manager
    .createQueryBuilder(PayoutBatch, 'batch')
    .setLock('pessimistic_write')
    .where('batch.id = :id', { id })
    .getOne();
  if (!batch) throw new NotFoundException(t('payoutBatch.notFound'));
  if (batch.method !== PayoutMethod.MANUAL) {
    throw new BadRequestException(t('payoutBatch.notManual'));
  }
  if (batch.status !== PayoutBatchStatus.OPEN) {
    throw new BadRequestException(t('payoutBatch.notOpen'));
  }
  return batch;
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
