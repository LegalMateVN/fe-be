import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { User } from '../user/entities/user.entity';
import { Consultation } from './entities/consultation.entity';

// What the client sees of their consultation; ids stay internal (the slug
// is the public handle) and so does the fee split.
export function toClientConsultation(
  consultation: Consultation,
  lawyer: LawyerProfile & { user: User },
) {
  return {
    slug: consultation.slug,
    mode: consultation.mode,
    channel: consultation.channel,
    status: consultation.status,
    settlementStatus: consultation.settlementStatus,
    startAt: consultation.startAt,
    endAt: consultation.endAt,
    respondBy: consultation.respondBy,
    serviceName: consultation.serviceName,
    price: consultation.price,
    problemDescription: consultation.problemDescription,
    lawyer: { slug: lawyer.slug, name: lawyer.user.name },
    createdAt: consultation.createdAt,
  };
}

export type ClientConsultation = ReturnType<typeof toClientConsultation>;
