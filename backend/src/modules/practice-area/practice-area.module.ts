import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PracticeArea } from './entities/practice-area.entity';
import {
  PracticeAreaAdminController,
  PracticeAreaController,
} from './practice-area.controller';
import { PracticeAreaService } from './practice-area.service';

@Module({
  imports: [TypeOrmModule.forFeature([PracticeArea])],
  controllers: [PracticeAreaController, PracticeAreaAdminController],
  providers: [PracticeAreaService],
  exports: [PracticeAreaService],
})
export class PracticeAreaModule {}
