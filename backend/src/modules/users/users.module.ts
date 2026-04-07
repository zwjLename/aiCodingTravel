import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { SupabaseProvider } from '../../config/supabase.provider';

@Module({
  providers: [UsersService, SupabaseProvider],
  exports: [UsersService],
})
export class UsersModule {}
