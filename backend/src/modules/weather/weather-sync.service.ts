import { Injectable, Logger, Inject } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class WeatherSyncService {
  private readonly logger = new Logger(WeatherSyncService.name);

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
  ) {}

  // 每小时执行一次天气同步
  @Cron(CronExpression.EVERY_HOUR)
  async handleCron() {
    this.logger.log('开始定时天气数据同步...');
    await this.syncAllWeather();
  }

  async syncAllWeather() {
    const supabase = this.supabase;

    // 获取所有活跃行程涉及的城市
    const { data: trips, error } = await supabase
      .from('trips')
      .select('destination_code')
      .gte('end_date', new Date().toISOString().split('T')[0])
      .not('destination_code', 'is', null);

    if (error) {
      this.logger.error('获取行程城市失败:', error);
      return;
    }

    // 去重获取城市编码
    const cityCodes = [...new Set(trips?.map(t => t.destination_code) || [])];
    
    if (cityCodes.length === 0) {
      this.logger.log('没有需要更新天气数据的城市');
      return;
    }

    this.logger.log(`需要更新 ${cityCodes.length} 个城市的天气数据`);

    // 批量更新每个城市
    for (const cityCode of cityCodes) {
      try {
        await this.syncCityWeather(cityCode);
        // 添加延迟避免API限流
        await this.delay(200);
      } catch (error) {
        this.logger.error(`同步 ${cityCode} 天气失败:`, error.message);
      }
    }

    this.logger.log('天气数据同步完成');
  }

  async syncCityWeather(cityCode: string) {
    const apiHost = this.configService.get<string>('qweather.apiHost');
    const supabase = this.supabase;

    // 检查是否需要更新（缓存2小时）
    const { data: existing } = await supabase
      .from('weather_cache')
      .select('fetched_at')
      .eq('city_code', cityCode)
      .order('fetched_at', { ascending: false })
      .limit(1);

    if (existing && existing.length > 0) {
      const lastFetch = new Date(existing[0].fetched_at);
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      
      if (lastFetch > twoHoursAgo) {
        this.logger.debug(`${cityCode} 缓存数据仍然有效，跳过更新`);
        return;
      }
    }

    // 调用天气API
    const response = await firstValueFrom(
      this.httpService.get(`https://${apiHost}/v7/weather/7d`, {
        params: { location: cityCode },
      }),
    );

    if (response.data.code !== '200') {
      throw new Error(`API error: ${response.data.code}`);
    }

    // 保存到数据库
    const daily = response.data.daily;
    let updatedCount = 0;

    for (const day of daily) {
      const weatherData = {
        cityCode,
        forecastDate: day.fxDate,
        tempMax: parseFloat(day.tempMax),
        tempMin: parseFloat(day.tempMin),
        weatherDay: day.textDay,
        weatherNight: day.textNight,
        windDay: `${day.windDirDay} ${day.windScaleDay}级`,
        windNight: `${day.windDirNight} ${day.windScaleNight}级`,
        humidity: parseFloat(day.humidity),
        pressure: parseFloat(day.pressure),
        visibility: parseFloat(day.vis),
        uvIndex: parseInt(day.uvIndex),
        sunrise: day.sunrise,
        sunset: day.sunset,
        isCached: false,
      };

      const { error } = await supabase
        .from('weather_cache')
        .upsert({
          city_code: cityCode,
          forecast_date: day.fxDate,
          weather_data: weatherData,
          fetched_at: new Date().toISOString(),
        }, {
          onConflict: 'city_code,forecast_date',
        });

      if (error) {
        this.logger.error(`保存 ${cityCode} ${day.fxDate} 天气失败:`, error);
      } else {
        updatedCount++;
      }
    }

    this.logger.log(`${cityCode} 成功更新 ${updatedCount} 天天气数据`);
  }

  // 清理过期缓存（3天前的数据）
  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async cleanExpiredCache() {
    const supabase = this.supabase;
    
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const { error, count } = await supabase
      .from('weather_cache')
      .delete({ count: 'exact' })
      .lt('fetched_at', threeDaysAgo.toISOString());

    if (error) {
      this.logger.error('清理过期缓存失败:', error);
    } else {
      this.logger.log(`清理了 ${count} 条过期天气缓存`);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}
