import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PageOptionsDto, Paginated, paginate } from 'src/common/pagination';
import { Role } from 'src/global/globalEnum';
import { EntityManager, In, IsNull, Repository } from 'typeorm';
import { PushDispatcherService } from '../push/push-dispatcher.service';
import { User } from '../user/entities/user.entity';
import { Notification, NotificationData } from './entities/notification.entity';
import { NotificationType } from './enums/notification-type.enum';

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(Notification)
    private readonly repository: Repository<Notification>,
    // Optional so tests that only exercise the bell need not provide it.
    @Optional() private readonly push?: PushDispatcherService,
  ) {}

  // `manager` lets a caller create the notification inside its own DB
  // transaction, so e.g. an approval and its notification commit together.
  async create(
    userId: number,
    type: NotificationType,
    data: NotificationData = {},
    manager?: EntityManager,
  ): Promise<void> {
    const repo = manager?.getRepository(Notification) ?? this.repository;
    await repo.insert({ userId, type, data });
    // Only a nudge: the dispatcher sends once the row is committed.
    this.push?.nudge();
  }

  // The same notification to many people at once (a voucher handed out to
  // a whole audience): one INSERT with the ids as a single array parameter,
  // so no audience size runs into Postgres' bind-parameter limit.
  async notifyUsers(
    userIds: readonly number[],
    type: NotificationType,
    data: NotificationData = {},
    manager?: EntityManager,
  ): Promise<void> {
    if (userIds.length === 0) return;
    const em = manager ?? this.repository.manager;
    await em.query(
      `INSERT INTO "Notifications" ("userId", "type", "data")
       SELECT unnest($1::int[]), $2, $3::jsonb`,
      [userIds, type, JSON.stringify(data)],
    );
    this.push?.nudge();
  }

  async notifyAdmins(
    type: NotificationType,
    data: NotificationData = {},
    manager?: EntityManager,
  ): Promise<void> {
    await this.notifyRoles([Role.ADMIN], type, data, manager);
  }

  // Money waiting for someone (a withdrawal to pay, a payout that failed):
  // the accountant acts on it, the admin follows along.
  async notifyFinanceStaff(
    type: NotificationType,
    data: NotificationData = {},
    manager?: EntityManager,
  ): Promise<void> {
    await this.notifyRoles([Role.ADMIN, Role.ACCOUNTANT], type, data, manager);
  }

  private async notifyRoles(
    roles: Role[],
    type: NotificationType,
    data: NotificationData,
    manager?: EntityManager,
  ): Promise<void> {
    const em = manager ?? this.repository.manager;
    const staff = await em.getRepository(User).find({
      select: { id: true },
      where: { role: In(roles), isActive: true },
    });
    if (staff.length === 0) return;

    await em
      .getRepository(Notification)
      .insert(staff.map((person) => ({ userId: person.id, type, data })));
  }

  findForUser(
    userId: number,
    query: PageOptionsDto,
  ): Promise<Paginated<Notification>> {
    const qb = this.repository
      .createQueryBuilder('notification')
      .where('notification.userId = :userId', { userId })
      .orderBy('notification.createdAt', 'DESC')
      .addOrderBy('notification.id', 'DESC');
    return paginate(qb, query);
  }

  countUnread(userId: number): Promise<number> {
    return this.repository.countBy({ userId, readAt: IsNull() });
  }

  // Scoped by userId so a user can't mark someone else's notification;
  // already-read rows are left untouched, which makes this idempotent.
  async markRead(userId: number, id: number): Promise<void> {
    await this.repository.update(
      { id, userId, readAt: IsNull() },
      { readAt: new Date() },
    );
  }

  async markAllRead(userId: number): Promise<void> {
    await this.repository.update(
      { userId, readAt: IsNull() },
      { readAt: new Date() },
    );
  }
}
