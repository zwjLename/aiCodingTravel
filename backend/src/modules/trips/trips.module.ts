import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';
import { TripGenerationService } from './trip-generation.service';
import { SupabaseProvider } from '../../config/supabase.provider';
import { RedisProvider } from '../../config/redis.provider';

@Module({
  imports: [HttpModule],
  controllers: [TripsController],
  providers: [TripsService, TripGenerationService, SupabaseProvider, RedisProvider],
  exports: [TripsService],
})
export class TripsModule {}
