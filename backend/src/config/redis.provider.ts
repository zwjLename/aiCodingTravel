import { Provider } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

// 模拟Redis客户端
class MockRedis {
  private store = new Map<string, string>();

  async get(key: string): Promise<string | null> {
    return this.store.get(key) || null;
  }

  async setex(key: string, seconds: number, value: string): Promise<void> {
    this.store.set(key, value);
    // 模拟过期
    setTimeout(() => this.store.delete(key), seconds * 1000);
  }

  async del(key: string): Promise<void> {
    this.store.delete(key);
  }
}

export const RedisProvider: Provider = {
  provide: 'REDIS_CLIENT',
  useFactory: (configService: ConfigService): Redis | MockRedis => {
    const host = configService.get<string>('redis.host');
    const port = configService.get<number>('redis.port');
    const password = configService.get<string>('redis.password');

    // 如果没有配置Redis，使用模拟客户端
    if (host === 'localhost' && !password) {
      console.warn('Redis not configured, using mock client');
      return new MockRedis() as any;
    }

    return new Redis({
      host: host || 'localhost',
      port: port || 6379,
      password: password || undefined,
    });
  },
  inject: [ConfigService],
};
