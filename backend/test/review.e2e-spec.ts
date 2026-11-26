import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Role } from 'src/global/globalEnum';
import { ConsultationBookingService } from 'src/modules/consultation/consultation-booking.service';
import { ConsultationLifecycleService } from 'src/modules/consultation/consultation-lifecycle.service';
import { ConsultationService } from 'src/modules/consultation/consultation.service';
import { Consultation } from 'src/modules/consultation/entities/consultation.entity';
import { LawyerProfile } from 'src/modules/lawyer/entities/lawyer-profile.entity';
import { Notification } from 'src/modules/notification/entities/notification.entity';
import { NotificationType } from 'src/modules/notification/enums/notification-type.enum';
import { ReviewAnonymity, ReviewSort } from 'src/modules/review/dto/review.dto';
import { Review } from 'src/modules/review/entities/review.entity';
import { ReviewService } from 'src/modules/review/review.service';
import { User } from 'src/modules/user/entities/user.entity';
import { DataSource } from 'typeorm';
import {
  ConsultationFixtures,
  DURATION_MINUTES,
  MINUTE_MS,
  TestLawyer,
} from './consultation-fixtures';

const OUTCOME = {
  summary: 'Đã trao đổi về hợp đồng thuê nhà.',
  legalBasis: 'Điều 472 Bộ luật Dân sự 2015.',
  recommendations: 'Gửi văn bản yêu cầu chủ nhà trả lại tiền cọc.',
};

// ReviewService against the real database (see ConsultationFixtures). The
// consultations are taken to `completed` through the real lifecycle, with
// their dates moved into the past instead of waiting.
//
//   npm run test:e2e -- review
describe('ReviewService (database)', () => {
  const fixtures = new ConsultationFixtures('review-test');
  let dataSource: DataSource;
  let booking: ConsultationBookingService;
  let lifecycle: ConsultationLifecycleService;
  let consultations: ConsultationService;
  let reviews: ReviewService;

  beforeAll(async () => {
    await fixtures.init();
    dataSource = fixtures.dataSource;
    booking = fixtures.moduleRef.get(ConsultationBookingService);
    lifecycle = fixtures.moduleRef.get(ConsultationLifecycleService);
    consultations = fixtures.moduleRef.get(ConsultationService);
    reviews = fixtures.moduleRef.get(ReviewService);
  });

  afterAll(async () => {
    // Reviews RESTRICT deleting their users, and CASCADE from the
    // consultations the clean-up deletes.
    await fixtures.cleanUp();
  });

  interface Booked {
    client: User;
    slug: string;
  }

  // A consultation of `lawyer` (a fresh one by default) with a new client,
  // booked and, unless `complete` is false, taken to completed.
  async function consultation(
    lawyer?: TestLawyer,
    complete = true,
  ): Promise<Booked & { lawyer: TestLawyer }> {
    const owner = lawyer ?? (await fixtures.createLawyer());
    const client = await fixtures.createUser(Role.USER, 1_000_000);
    // Earlier consultations of a shared lawyer were moved into the past,
    // so the same open time is free again; their past times must differ.
    const taken = await dataSource.manager.countBy(Consultation, {
      lawyerProfileId: owner.profile.id,
    });
    const { slug } = await booking.bookScheduled(client.id, {
      serviceId: owner.service.id,
      startAt: owner.startAt.toISOString(),
      problemDescription: 'Tôi cần tư vấn về hợp đồng thuê nhà.',
    });
    if (complete) {
      await lifecycle.accept(owner.user.id, slug);
      const { id } = await dataSource.manager.findOneByOrFail(Consultation, {
        slug,
      });
      // Long past, so it can't overlap another past one of this lawyer.
      const pastStart = new Date(
        Date.now() - (taken + 2) * DURATION_MINUTES * MINUTE_MS * 2,
      );
      await dataSource.manager.update(Consultation, id, {
        startAt: pastStart,
        endAt: new Date(pastStart.getTime() + DURATION_MINUTES * MINUTE_MS),
      });
      await lifecycle.start(id);
      await lifecycle.submitSummary(owner.user.id, slug, OUTCOME);
    }
    return { lawyer: owner, client, slug };
  }

  const profileOf = (lawyer: TestLawyer) =>
    dataSource.manager.findOneByOrFail(LawyerProfile, {
      id: lawyer.profile.id,
    });

  it('reviews a completed consultation once, updates the rating and tells the lawyer', async () => {
    const { lawyer, client, slug } = await consultation();
    const before = await consultations.findOneForClient(client.id, slug);
    expect(before).toMatchObject({ canReview: true, review: null });

    const review = await reviews.create(client.id, slug, {
      rating: 4,
      comment: 'Luật sư giải thích rõ ràng.',
    });
    expect(review).toMatchObject({
      rating: 4,
      comment: 'Luật sư giải thích rõ ràng.',
      isAnonymous: false,
      isHidden: false,
    });
    expect(await profileOf(lawyer)).toMatchObject({
      reviewCount: 1,
      avgRating: 4,
    });
    const after = await consultations.findOneForClient(client.id, slug);
    expect(after).toMatchObject({ canReview: false, review: { rating: 4 } });
    const forLawyer = await consultations.findOneForLawyer(
      lawyer.user.id,
      slug,
    );
    expect(forLawyer.review).toMatchObject({ rating: 4 });

    const notifications = await dataSource.manager.findBy(Notification, {
      userId: lawyer.user.id,
      type: NotificationType.REVIEW_RECEIVED,
    });
    expect(notifications).toHaveLength(1);
    expect(notifications[0].data).toMatchObject({
      consultationSlug: slug,
      rating: 4,
      name: 'Khách Kiểm Thử',
    });

    await expect(
      reviews.create(client.id, slug, { rating: 5 }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses a consultation that has not taken place, or someone else’s', async () => {
    const pending = await consultation(undefined, false);
    await expect(
      reviews.create(pending.client.id, pending.slug, { rating: 5 }),
    ).rejects.toBeInstanceOf(ConflictException);

    const done = await consultation();
    await expect(
      reviews.create(pending.client.id, done.slug, { rating: 5 }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      reviews.update(done.client.id, done.slug, { rating: 5 }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('averages the visible reviews; hiding one takes it out until shown again', async () => {
    const lawyer = await fixtures.createLawyer();
    const first = await consultation(lawyer);
    const second = await consultation(lawyer);
    await reviews.create(first.client.id, first.slug, { rating: 5 });
    await reviews.create(second.client.id, second.slug, { rating: 2 });
    expect(await profileOf(lawyer)).toMatchObject({
      reviewCount: 2,
      avgRating: 3.5,
    });

    await reviews.update(second.client.id, second.slug, { rating: 3 });
    expect(await profileOf(lawyer)).toMatchObject({ avgRating: 4 });
    await expect(
      reviews.update(second.client.id, second.slug, {
        rating: null as unknown as number,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const { id } = await dataSource.manager.findOneByOrFail(Review, {
      userId: second.client.id,
    });
    const admin = await fixtures.createUser(Role.ADMIN);
    const hidden = await reviews.setHidden(id, true, admin.id);
    expect(hidden).toMatchObject({
      isHidden: true,
      reviewer: { name: 'Khách Kiểm Thử' },
    });
    expect(await profileOf(lawyer)).toMatchObject({
      reviewCount: 1,
      avgRating: 5,
    });
    // Editing doesn't bring it back.
    await reviews.update(second.client.id, second.slug, { rating: 1 });
    expect(await profileOf(lawyer)).toMatchObject({ reviewCount: 1 });
    const { items } = await reviews.findVisibleByLawyer(lawyer.profile.id, {
      page: 1,
      limit: 10,
      skip: 0,
    });
    expect(items.map((item) => item.rating)).toEqual([5]);

    await reviews.setHidden(id, false, admin.id);
    expect(await profileOf(lawyer)).toMatchObject({
      reviewCount: 2,
      avgRating: 3,
    });
  });

  it('counts reviews of one lawyer landing at once', async () => {
    const lawyer = await fixtures.createLawyer();
    const booked: Booked[] = [];
    for (let i = 0; i < 4; i += 1) booked.push(await consultation(lawyer));
    await Promise.all(
      booked.map(({ client, slug }, i) =>
        reviews.create(client.id, slug, { rating: i + 2 }),
      ),
    );
    expect(await profileOf(lawyer)).toMatchObject({
      reviewCount: 4,
      avgRating: 3.5,
    });
  });

  it('tells the lawyer when the rating or the comment changes, not the anonymity alone', async () => {
    const { lawyer, client, slug } = await consultation();
    await reviews.create(client.id, slug, { rating: 4, comment: 'Tốt.' });
    const updates = () =>
      dataSource.manager.findBy(Notification, {
        userId: lawyer.user.id,
        type: NotificationType.REVIEW_UPDATED,
      });

    await reviews.update(client.id, slug, { isAnonymous: true });
    expect(await updates()).toHaveLength(0);
    await reviews.update(client.id, slug, { rating: 2 });
    await reviews.update(client.id, slug, { comment: 'Chưa rõ ràng.' });
    const sent = await updates();
    expect(sent).toHaveLength(2);
    expect(sent.map((n) => n.data)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          rating: 2,
          previousRating: 4,
          name: 'Khách Kiểm Thử',
        }),
      ]),
    );
  });

  it('filters and orders the public list and the admins’ list', async () => {
    const lawyer = await fixtures.createLawyer();
    const written = [
      { rating: 5, comment: 'Rất tốt.' },
      { rating: 2, comment: null },
      { rating: 4, comment: 'Ổn.' },
    ];
    const clients: User[] = [];
    for (const { rating, comment } of written) {
      const booked = await consultation(lawyer);
      clients.push(booked.client);
      // The 2-star one is anonymous.
      await reviews.create(booked.client.id, booked.slug, {
        rating,
        comment,
        isAnonymous: rating === 2,
      });
    }
    const page = { page: 1, limit: 10, skip: 0 };
    const ratingsOf = async (query: Record<string, unknown>) =>
      (
        await reviews.findVisibleByLawyer(lawyer.profile.id, {
          ...page,
          ...query,
        })
      ).items.map((item) => item.rating);

    expect(await ratingsOf({})).toEqual([4, 2, 5]);
    expect(await ratingsOf({ sort: ReviewSort.HIGHEST })).toEqual([5, 4, 2]);
    expect(await ratingsOf({ sort: ReviewSort.LOWEST })).toEqual([2, 4, 5]);
    expect(await ratingsOf({ rating: 4 })).toEqual([4]);
    expect(await ratingsOf({ withComment: true })).toEqual([4, 5]);
    expect(await reviews.countWithComment(lawyer.profile.id)).toBe(2);
    // Words of the comment, accents and case aside; % is just a character.
    expect(await ratingsOf({ q: 'RAT TOT' })).toEqual([5]);
    expect(await ratingsOf({ q: 'ổn', rating: 4 })).toEqual([4]);
    expect(await ratingsOf({ q: '%' })).toEqual([]);

    // Admins find a reviewer by email, and narrow by anonymity.
    const byEmail = await reviews.findAllForAdmin({
      ...page,
      search: clients[1].email.slice(0, 30).toUpperCase(),
    });
    expect(byEmail.items.map((item) => item.rating)).toEqual([2]);
    const anonymous = await reviews.findAllForAdmin({
      ...page,
      search: lawyer.user.email,
      anonymity: ReviewAnonymity.ANONYMOUS,
    });
    expect(anonymous.items.map((item) => item.rating)).toEqual([2]);
    const named = await reviews.findAllForAdmin({
      ...page,
      search: lawyer.user.email,
      anonymity: ReviewAnonymity.NAMED,
      sort: ReviewSort.HIGHEST,
    });
    expect(named.items.map((item) => item.rating)).toEqual([5, 4]);
  });
});
