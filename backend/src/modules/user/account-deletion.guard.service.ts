import { BadRequestException, HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ResponseData } from 'src/global/globalClass';
import { In, Repository } from 'typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { ConsultationStatus } from '../consultation/enums/consultation.enums';
import { Wallet } from '../wallet/entities/wallet.entity';
import { WithdrawalRequest } from '../withdrawal/entities/withdrawal-request.entity';
import { WithdrawalStatus } from '../withdrawal/enums/withdrawal.enums';
import {
  DeletionBlocker,
  DeletionState,
  findDeletionBlockers,
} from './account-deletion';

// A consultation is still going on while it can still cost or pay money.
const ACTIVE_CONSULTATION_STATUSES = [
  ConsultationStatus.REQUESTED,
  ConsultationStatus.CONFIRMED,
  ConsultationStatus.IN_PROGRESS,
  ConsultationStatus.AWAITING_SUMMARY,
  ConsultationStatus.DISPUTED,
];

// Reads the state that decides whether an account may be deleted
// (phase2-data-model.md §7). Separate from UserService, and working off
// repositories rather than the wallet and withdrawal services, so the user
// module doesn't have to depend on the money modules.
@Injectable()
export class AccountDeletionGuard {
  constructor(
    @InjectRepository(Wallet)
    private readonly walletRepository: Repository<Wallet>,
    @InjectRepository(WithdrawalRequest)
    private readonly withdrawalRepository: Repository<WithdrawalRequest>,
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
  ) {}

  async getState(userId: number): Promise<DeletionState> {
    const wallet = await this.walletRepository.findOneBy({ userId });
    const [pendingWithdrawals, asClient, asLawyer] = await Promise.all([
      this.withdrawalRepository.countBy({
        userId,
        status: WithdrawalStatus.PENDING,
      }),
      this.consultationRepository.countBy({
        userId,
        status: In(ACTIVE_CONSULTATION_STATUSES),
      }),
      this.consultationRepository.count({
        where: {
          lawyerProfile: { userId },
          status: In(ACTIVE_CONSULTATION_STATUSES),
        },
      }),
    ]);
    return {
      balance: wallet?.balance ?? 0,
      pendingBalance: wallet?.pendingBalance ?? 0,
      pendingWithdrawals,
      activeConsultations: asClient + asLawyer,
    };
  }

  async findBlockers(userId: number): Promise<DeletionBlocker[]> {
    return findDeletionBlockers(await this.getState(userId));
  }

  // The reasons travel in `data` so the screen can list each one with its
  // own "withdraw first" / "finish the session first" wording.
  async assertDeletable(userId: number): Promise<void> {
    const blockers = await this.findBlockers(userId);
    if (blockers.length > 0) {
      throw new BadRequestException(
        new ResponseData(
          blockers,
          HttpStatus.BAD_REQUEST,
          'user.deletionBlocked',
        ),
      );
    }
  }
}
