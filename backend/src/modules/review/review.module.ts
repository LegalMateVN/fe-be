import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Consultation } from '../consultation/entities/consultation.entity';
import { NotificationModule } from '../notification/notification.module';
import { Review } from './entities/review.entity';
import { ReviewAdminController } from './review-admin.controller';
import { ReviewController } from './review.controller';
import { ReviewService } from './review.service';

// Reads consultations through their entity rather than ConsultationModule,
// which imports this one to show a consultation's review.
@Module({
  imports: [
    TypeOrmModule.forFeature([Review, Consultation]),
    NotificationModule,
  ],
  controllers: [ReviewController, ReviewAdminController],
  providers: [ReviewService],
  // LawyerModule lists a lawyer's reviews on the public profile;
  // ConsultationModule shows a consultation's review.
  exports: [ReviewService],
})
export class ReviewModule {}
