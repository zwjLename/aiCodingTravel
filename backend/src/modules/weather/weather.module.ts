import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { ScheduleModule } from '@nestjs/schedule';
import { WeatherController } from './weather.controller';
import { WeatherService } from './weather.service';
import { WeatherSyncService } from './weather-sync.service';
import { SupabaseProvider } from '../../config/supabase.provider';
import { RedisProvider } from '../../config/redis.provider';

@Module({
  imports: [HttpModule, ScheduleModule.forRoot()],
  controllers: [WeatherController],
  providers: [WeatherService, WeatherSyncService, SupabaseProvider, RedisProvider],
  exports: [WeatherService],
})
export class WeatherModule {}
