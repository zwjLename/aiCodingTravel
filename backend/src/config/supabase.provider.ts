import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';

export const SupabaseProvider: Provider = {
  provide: 'SUPABASE_CLIENT',
  useFactory: (configService: ConfigService): SupabaseClient => {
    const url = configService.get<string>('supabase.url');
    const key = configService.get<string>('supabase.serviceRoleKey') || 
                configService.get<string>('supabase.publishableKey');

    if (!url || !key || url === 'your_supabase_url') {
      // 返回一个模拟的客户端用于演示
      console.warn('Supabase not configured, using mock client');
      return createClient('http://localhost:54321', 'mock-key');
    }

    return createClient(url, key);
  },
  inject: [ConfigService],
};
