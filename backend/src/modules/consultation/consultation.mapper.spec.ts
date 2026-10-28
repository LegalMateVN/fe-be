import { LawyerProfile } from '../lawyer/entities/lawyer-profile.entity';
import { User } from '../user/entities/user.entity';
import {
  actorOf,
  toAdminConsultation,
  toClientConsultation,
  toLawyerConsultation,
} from './consultation.mapper';
import { Consultation } from './entities/consultation.entity';
import {
  ConsultationMode,
  ConsultationStatus,
} from './enums/consultation.enums';

const CLIENT_ID = 10;
const LAWYER_USER_ID = 20;
const ADMIN_ID = 1;

function consultation(overrides: Partial<Consultation> = {}): Consultation {
  const client = { id: CLIENT_ID, name: 'Khách', email: 'k@x.vn' } as User;
  const lawyer = {
    id: LAWYER_USER_ID,
    name: 'Luật sư',
    email: 'ls@x.vn',
    deletedAt: new Date(),
  } as User;
  return {
    userId: CLIENT_ID,
    user: { ...client, deletedAt: null },
    lawyerProfile: {
      slug: 'profile-slug',
      userId: LAWYER_USER_ID,
      user: lawyer,
    } as LawyerProfile,
    status: ConsultationStatus.CANCELLED,
    endAt: new Date('2026-10-28T04:00:00Z'),
    cancelledById: null,
    summarySubmittedAt: null,
    ...overrides,
  } as Consultation;
}

describe('actorOf', () => {
  it('names the two sides, the cron, and anyone else as an admin', () => {
    const row = consultation();
    const of = (actorId: number | null) =>
      actorOf(row, LAWYER_USER_ID, actorId);
    expect(of(CLIENT_ID)).toBe('client');
    expect(of(LAWYER_USER_ID)).toBe('lawyer');
    expect(of(null)).toBe('system');
    expect(of(ADMIN_ID)).toBe('admin');
  });
});

describe('who cancelled, as each side reads it', () => {
  const rules = {
    now: new Date('2026-10-28T05:00:00Z'),
    cancelCutoffMinutes: 30,
  };
  const views = (cancelledById: number) => {
    const row = consultation({
      cancelledById,
      mode: ConsultationMode.SCHEDULED,
      startAt: new Date('2026-10-28T03:00:00Z'),
    });
    const lawyer = row.lawyerProfile as LawyerProfile & { user: User };
    return [
      toClientConsultation(row, lawyer, rules).cancelledBy,
      toLawyerConsultation(row, row.user, LAWYER_USER_ID, rules).cancelledBy,
    ];
  };

  it('names the side that cancelled', () => {
    expect(views(CLIENT_ID)).toEqual(['client', 'client']);
    expect(views(LAWYER_USER_ID)).toEqual(['lawyer', 'lawyer']);
  });

  // A forced deletion cancels under the admin's id; it used to read as the
  // lawyer's doing to the client, and as the lawyer's own to the lawyer.
  it('says an admin cancelled it, not the lawyer', () => {
    expect(views(ADMIN_ID)).toEqual(['admin', 'admin']);
  });
});

describe('toAdminConsultation', () => {
  const now = new Date('2026-10-28T05:00:00Z');

  it('says an admin cancelled it when a forced deletion did', () => {
    const row = toAdminConsultation(
      consultation({ cancelledById: ADMIN_ID }),
      now,
    );
    expect(row.cancelledBy).toBe('admin');
  });

  it("keeps a deleted account's name and email, marked as deleted", () => {
    const row = toAdminConsultation(consultation(), now);
    expect(row.client).toEqual({
      id: CLIENT_ID,
      name: 'Khách',
      email: 'k@x.vn',
      isDeleted: false,
    });
    expect(row.lawyer).toMatchObject({ name: 'Luật sư', isDeleted: true });
  });

  it('marks the time as up only while it is still in progress', () => {
    const endAt = new Date('2026-10-28T04:00:00Z');
    expect(
      toAdminConsultation(
        consultation({ status: ConsultationStatus.IN_PROGRESS, endAt }),
        now,
      ).overdueSince,
    ).toEqual(endAt);
    expect(toAdminConsultation(consultation({ endAt }), now).overdueSince).toBe(
      null,
    );
  });
});
