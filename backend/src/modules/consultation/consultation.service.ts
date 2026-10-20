import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, LessThan, MoreThan, Repository } from 'typeorm';
import { Consultation } from './entities/consultation.entity';
import { LIVE_CONSULTATION_STATUSES } from './enums/consultation.enums';

export interface TimeRange {
  startAt: Date;
  endAt: Date;
}

// Read side only for now: the public profile needs the lawyer's booked
// time to show which hours are still open. Hiring, accepting and the
// lifecycle transitions come with the booking step.
@Injectable()
export class ConsultationService {
  constructor(
    @InjectRepository(Consultation)
    private readonly consultationRepository: Repository<Consultation>,
  ) {}

  // Time held by the lawyer's live consultations overlapping [from, to).
  // Only the ranges — who booked and why stays private.
  async findBusyRanges(
    lawyerProfileId: number,
    from: Date,
    to: Date,
  ): Promise<TimeRange[]> {
    const rows = await this.consultationRepository.find({
      select: { startAt: true, endAt: true },
      where: {
        lawyerProfileId,
        status: In(LIVE_CONSULTATION_STATUSES),
        startAt: LessThan(to),
        endAt: MoreThan(from),
      },
      order: { startAt: 'ASC' },
    });
    return rows.map(({ startAt, endAt }) => ({ startAt, endAt }));
  }
}
