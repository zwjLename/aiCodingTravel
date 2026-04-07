import { Module } from '@nestjs/common';
import { ReviewsController } from './reviews.controller';
import { ReviewsService } from './reviews.service';
import { SupabaseProvider } from '../../config/supabase.provider';

@Module({
  controllers: [ReviewsController],
  providers: [ReviewsService, SupabaseProvider],
  exports: [ReviewsService],
})
export class ReviewsModule {}
