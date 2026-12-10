import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { PageOptionsDto, Paginated, paginate } from 'src/common/pagination';
import { Role } from 'src/global/globalEnum';
import { EntityManager, IsNull, Repository } from 'typeorm';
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

  async notifyAdmins(
    type: NotificationType,
    data: NotificationData = {},
    manager?: EntityManager,
  ): Promise<void> {
    const em = manager ?? this.repository.manager;
    const admins = await em.getRepository(User).find({
      select: { id: true },
      where: { role: Role.ADMIN, isActive: true },
    });
    if (admins.length === 0) return;

    await em
      .getRepository(Notification)
      .insert(admins.map((admin) => ({ userId: admin.id, type, data })));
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
