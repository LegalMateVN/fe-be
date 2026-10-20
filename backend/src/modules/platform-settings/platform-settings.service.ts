import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { omitUndefined } from 'src/common/omit-undefined';
import { t } from 'src/i18n/messages';
import { Repository } from 'typeorm';
import { UpdatePlatformSettingDto } from './dto/update-platform-setting.dto';
import { PlatformSetting } from './entities/platform-setting.entity';

const SETTING_ID = 1;

@Injectable()
export class PlatformSettingsService {
  constructor(
    @InjectRepository(PlatformSetting)
    private readonly repository: Repository<PlatformSetting>,
  ) {}

  // The row is seeded by the migration and the CHECK (id = 1) keeps it the
  // only one, so a missing row means the migration didn't run — fail loudly
  // rather than silently invent defaults that could drift from the DB's.
  get(): Promise<PlatformSetting> {
    return this.repository.findOneByOrFail({ id: SETTING_ID });
  }

  async update(
    dto: UpdatePlatformSettingDto,
    adminId: number,
  ): Promise<PlatformSetting> {
    const setting = await this.get();
    const changes = omitUndefined(dto);
    const next = { ...setting, ...changes };

    if (next.minServicePrice > next.maxServicePrice) {
      throw new BadRequestException(t('platformSettings.servicePriceRange'));
    }
    if (next.minWithdrawalAmount > next.dailyWithdrawalLimit) {
      throw new BadRequestException(t('platformSettings.withdrawalRange'));
    }

    Object.assign(setting, changes, { updatedById: adminId });
    return this.repository.save(setting);
  }
}
