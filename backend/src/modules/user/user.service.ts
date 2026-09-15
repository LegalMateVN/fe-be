import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import { extname } from 'path';
import { Role } from 'src/global/globalEnum';
import { t } from 'src/i18n/messages';
import { Repository } from 'typeorm';
import { Paginated, paginate } from 'src/common/pagination';
import { AVATAR_OBJECT_PREFIX, MinioService } from '../minio/minio.service';
import { ChangePasswordDto } from './dto/changePassword.dto';
import { CreateUserDto } from './dto/createUserRequest.dto';
import { QueryUserDto, UserStatusFilter } from './dto/queryUser.dto';
import { UpdateProfileDto } from './dto/updateProfile.dto';
import { UpdateUserDto } from './dto/UpdateUserRequest.dto';
import { User } from './entities/user.entity';

export type ChangePasswordResult =
  | { type: 'SUCCESS' }
  | { type: 'INVALID_CURRENT_PASSWORD' }
  | { type: 'NOT_FOUND' };

const AVATAR_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_AVATAR_FILE_SIZE = 3 * 1024 * 1024;

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private readonly minioService: MinioService,
    private readonly configService: ConfigService,
  ) {}

  // Attaches avatarUrl (built from avatarObjectKey) before returning a
  // user — see the comment on User.avatarUrl. Applied at EVERY point a
  // User is returned to a controller, not just avatar-related spots, so
  // this field is consistently present across every response containing
  // a User. Public — AuthService.login() needs to call it too (a logged-in
  // user comes from validateUser(), not through findOne()).
  //
  // Points at the Backend's domain (AvatarPublicController), no longer
  // directly at MinIO's domain/IP — self-hosted MinIO has no ready-made
  // public endpoint like AWS S3, see MinioService.signFileAccessToken. An
  // avatar is "not sensitive" (in the same spirit as the old comment on
  // AVATAR_OBJECT_PREFIX), so this public route doesn't need a
  // time-limited signed token like document/chat-attachment — the
  // objectKey right in the path is enough (a random, unguessable UUID).
  withAvatarUrl(user: User): User {
    user.avatarUrl = user.avatarObjectKey
      ? `${this.configService.getOrThrow<string>('BACKEND_PUBLIC_URL')}/${user.avatarObjectKey}`
      : null;
    return user;
  }

  async create(createUserDto: CreateUserDto): Promise<User> {
    this.logger.log(`Creating user email=${createUserDto.email}`);

    const existingUser = await this.userRepository.findOneBy({
      email: createUserDto.email,
    });

    if (existingUser) {
      throw new ConflictException(t('user.emailInUse'));
    }

    const hashedPassword = await bcrypt.hash(createUserDto.password, 10);
    const newUser = this.userRepository.create({
      email: createUserDto.email,
      name: createUserDto.name,
      phone: createUserDto.phone,
      dateOfBirth: createUserDto.dateOfBirth,
      password: hashedPassword,
      role: Role.USER,
    });

    const savedUser = await this.userRepository.save(newUser);
    return this.withAvatarUrl(this.withoutPassword(savedUser));
  }

  async registerAsUser(createUserDto: CreateUserDto): Promise<User> {
    return this.create(createUserDto);
  }

  async findAll(query: QueryUserDto): Promise<Paginated<User>> {
    // The system is only meant to have a single admin, and the user
    // management list should only show regular users — filtered right in
    // the query so pagination/totals come out correct.
    const qb = this.userRepository
      .createQueryBuilder('user')
      .where('user.role != :adminRole', { adminRole: Role.ADMIN });

    if (query.search?.trim()) {
      const search = `%${query.search.trim()}%`;
      qb.andWhere(
        '(unaccent(LOWER(user.name)) LIKE unaccent(LOWER(:search)) OR unaccent(LOWER(user.email)) LIKE unaccent(LOWER(:search)) OR user.phone LIKE :search)',
        { search },
      );
    }

    if (query.status === UserStatusFilter.ACTIVE) {
      qb.andWhere('user.isActive = :isActive', { isActive: true });
    } else if (query.status === UserStatusFilter.LOCKED) {
      qb.andWhere('user.isActive = :isActive', { isActive: false });
    }

    if (query.nameSortOrder) {
      qb.orderBy('user.name', query.nameSortOrder);
    } else {
      qb.orderBy('user.created_At', 'DESC');
    }

    const result = await paginate(qb, query);
    result.items = result.items.map((user) => this.withAvatarUrl(user));
    return result;
  }

  async findOne(id: number): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });
    return user ? this.withAvatarUrl(user) : null;
  }

  async update(id: number, updateUserDto: UpdateUserDto): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      return null;
    }

    const updateData = Object.fromEntries(
      Object.entries(updateUserDto).filter(([, value]) => value !== undefined),
    ) as Partial<Pick<User, 'name' | 'phone' | 'dateOfBirth' | 'isActive'>>;

    if (Object.keys(updateData).length > 0) {
      await this.userRepository.update(id, updateData);
    }

    const updated = await this.userRepository.findOneBy({ id });
    return updated ? this.withAvatarUrl(updated) : null;
  }

  async updateProfile(
    id: number,
    updateProfileDto: UpdateProfileDto,
  ): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });

    if (!user) {
      return null;
    }

    const updateData = Object.fromEntries(
      Object.entries(updateProfileDto).filter(
        ([, value]) => value !== undefined,
      ),
    ) as Partial<Pick<User, 'name' | 'phone' | 'dateOfBirth'>>;

    if (Object.keys(updateData).length > 0) {
      await this.userRepository.update(id, updateData);
    }

    const updated = await this.userRepository.findOneBy({ id });
    return updated ? this.withAvatarUrl(updated) : null;
  }

  // The old image (if any) is deleted from MinIO AFTER the new one saves
  // successfully — avoids leaving the user with no avatar at all if the
  // new upload fails partway through. Best-effort: a failure deleting the
  // old image is only logged, it doesn't block the response (unlike a new
  // upload failure — that one MUST block, since the user would otherwise
  // have no avatar to show at all).
  async uploadAvatar(
    id: number,
    file: Express.Multer.File,
  ): Promise<User | null> {
    if (!file) {
      throw new BadRequestException(t('validation.fileRequired'));
    }

    if (!AVATAR_ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      throw new BadRequestException(t('user.avatarTypeNotAllowed'));
    }

    if (file.size > MAX_AVATAR_FILE_SIZE) {
      throw new BadRequestException(t('user.avatarTooLarge'));
    }

    const user = await this.userRepository.findOneBy({ id });
    if (!user) {
      return null;
    }

    const extension = extname(file.originalname).toLowerCase();
    const objectKey = `${AVATAR_OBJECT_PREFIX}${randomUUID()}${extension}`;

    await this.minioService.uploadBuffer({
      objectKey,
      buffer: file.buffer,
      mimeType: file.mimetype,
    });

    const previousObjectKey = user.avatarObjectKey;
    user.avatarObjectKey = objectKey;
    await this.userRepository.save(user);

    if (previousObjectKey) {
      try {
        await this.minioService.removeObject(previousObjectKey);
      } catch (error) {
        this.logger.warn(
          `Failed to remove previous avatar key=${previousObjectKey}: ${error}`,
        );
      }
    }

    return this.withAvatarUrl(user);
  }

  async removeAvatar(id: number): Promise<User | null> {
    const user = await this.userRepository.findOneBy({ id });
    if (!user) {
      return null;
    }

    if (user.avatarObjectKey) {
      const objectKey = user.avatarObjectKey;
      user.avatarObjectKey = null;
      await this.userRepository.save(user);
      try {
        await this.minioService.removeObject(objectKey);
      } catch (error) {
        this.logger.warn(`Failed to remove avatar key=${objectKey}: ${error}`);
      }
    }

    return this.withAvatarUrl(user);
  }

  async remove(id: number): Promise<boolean> {
    const result = await this.userRepository.delete(id);
    return result.affected ? result.affected > 0 : false;
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.userRepository.findOneBy({ email });
  }

  async findByEmailWithPassword(email: string): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.email = :email', { email })
      .getOne();
  }

  async validateUser(email: string, password: string): Promise<User | null> {
    const user = await this.findByEmailWithPassword(email);

    if (!user) {
      return null;
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      return null;
    }

    if (!user.isActive) {
      throw new UnauthorizedException(t('auth.accountLocked'));
    }

    return user;
  }

  async findByIdWithPassword(id: number): Promise<User | null> {
    return this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('user.id = :id', { id })
      .getOne();
  }

  async changePassword(
    userId: number,
    changePasswordDto: ChangePasswordDto,
  ): Promise<ChangePasswordResult> {
    const user = await this.findByIdWithPassword(userId);

    if (!user) {
      return { type: 'NOT_FOUND' };
    }

    const isCurrentPasswordValid = await bcrypt.compare(
      changePasswordDto.currentPassword,
      user.password,
    );

    if (!isCurrentPasswordValid) {
      return { type: 'INVALID_CURRENT_PASSWORD' };
    }

    user.password = await bcrypt.hash(changePasswordDto.newPassword, 10);
    await this.userRepository.save(user);

    return { type: 'SUCCESS' };
  }

  async setPassword(userId: number, newPassword: string): Promise<void> {
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await this.userRepository.update(userId, { password: hashedPassword });
  }

  private withoutPassword(user: User): User {
    const safeUser = { ...user } as Partial<User> & {
      password?: string;
    };
    delete safeUser.password;

    return safeUser as User;
  }
}
