import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { AttractionsController } from './attractions.controller';
import { AttractionsService } from './attractions.service';
import { SupabaseProvider } from '../../config/supabase.provider';

@Module({
  imports: [HttpModule],
  controllers: [AttractionsController],
  providers: [AttractionsService, SupabaseProvider],
  exports: [AttractionsService],
})
export class AttractionsModule {}
