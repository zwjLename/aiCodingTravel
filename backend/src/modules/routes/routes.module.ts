import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { RoutesController } from './routes.controller';
import { RoutesService } from './routes.service';
import { SupabaseProvider } from '../../config/supabase.provider';

@Module({
  imports: [HttpModule],
  controllers: [RoutesController],
  providers: [RoutesService, SupabaseProvider],
  exports: [RoutesService],
})
export class RoutesModule {}
