import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ThinkingLevel } from './entities/thinking-level.entity';
import { ThinkingLevelAdminController } from './thinking-level-admin.controller';
import { ThinkingLevelController } from './thinking-level.controller';
import { ThinkingLevelService } from './thinking-level.service';

@Module({
  imports: [TypeOrmModule.forFeature([ThinkingLevel])],
  controllers: [ThinkingLevelController, ThinkingLevelAdminController],
  providers: [ThinkingLevelService],
  exports: [ThinkingLevelService],
})
export class ThinkingLevelModule {}
