import { Injectable, NotFoundException, Inject } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
import Redis from 'ioredis';
import { firstValueFrom } from 'rxjs';

interface WeatherInfo {
  cityCode: string;
  forecastDate: string;
  tempMax: number;
  tempMin: number;
  weatherDay: string;
  weatherNight: string;
  windDay: string;
  windNight: string;
  humidity: number;
  pressure: number;
  visibility: number;
  uvIndex: number;
  sunrise: string;
  sunset: string;
  isCached: boolean;
}

@Injectable()
export class WeatherService {
  private readonly CACHE_TTL = 2 * 60 * 60; // 2小时

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async getWeather(cityCode: string, date: string) {
    // 1. 尝试从Redis缓存获取
    const cacheKey = `weather:${cityCode}:${date}`;
    const cached = await this.redis.get(cacheKey);

    if (cached) {
      const weather = JSON.parse(cached);
      return {
        success: true,
        data: { ...weather, isCached: true },
      };
    }

    // 2. 从数据库缓存获取
    const dbCached = await this.getWeatherFromDB(cityCode, date);
    if (dbCached) {
      // 存入Redis
      await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(dbCached.weather_data));
      return {
        success: true,
        data: { ...dbCached.weather_data, isCached: true },
      };
    }

    // 3. 调用API获取
    try {
      const weatherData = await this.fetchWeatherFromAPI(cityCode, date);
      
      // 保存到缓存
      await this.saveWeatherCache(cityCode, date, weatherData);
      await this.redis.setex(cacheKey, this.CACHE_TTL, JSON.stringify(weatherData));

      return {
        success: true,
        data: { ...weatherData, isCached: false },
      };
    } catch (error) {
      // API失败，返回过期缓存（如果有）
      if (dbCached) {
        return {
          success: true,
          data: { ...dbCached.weather_data, isCached: true },
        };
      }
      throw error;
    }
  }

  async getTripWeatherForecast(tripId: string) {
    const supabase = this.supabase;

    const { data: trip, error } = await supabase
      .from('trips')
      .select('destination, destination_code, start_date, end_date')
      .eq('id', tripId)
      .single();

    if (error || !trip || !trip.destination_code) {
      throw new NotFoundException('行程不存在或未设置目的地');
    }

    const dates = this.generateDateRange(trip.start_date, trip.end_date);
    const weatherPromises = dates.map(date =>
      this.getWeather(trip.destination_code, date).then(res => ({
        date,
        weather: res.data,
      })),
    );

    const weatherResults = await Promise.all(weatherPromises);

    return {
      success: true,
      data: {
        tripId,
        destination: trip.destination,
        dates: weatherResults,
      },
    };
  }

  async triggerWeatherSync(cityCode?: string) {
    // 触发天气同步任务
    return {
      success: true,
      message: cityCode ? `已开始同步 ${cityCode} 天气数据` : '已开始同步所有城市天气数据',
    };
  }

  async getCacheStats() {
    const supabase = this.supabase;
    
    const { data, error, count } = await supabase
      .from('weather_cache')
      .select('city_code, fetched_at', { count: 'exact' });

    if (error) {
      throw new Error(`Failed to get cache stats: ${error.message}`);
    }

    const cityStats = (data || []).reduce((acc: any, curr: any) => {
      if (!acc[curr.city_code]) {
        acc[curr.city_code] = { count: 0, lastFetch: curr.fetched_at };
      }
      acc[curr.city_code].count++;
      if (new Date(curr.fetched_at) > new Date(acc[curr.city_code].lastFetch)) {
        acc[curr.city_code].lastFetch = curr.fetched_at;
      }
      return acc;
    }, {});

    return {
      success: true,
      data: {
        totalRecords: count || 0,
        cityCount: Object.keys(cityStats).length,
        cityStats,
      },
    };
  }

  private async getWeatherFromDB(cityCode: string, date: string) {
    const supabase = this.supabase;
    
    const { data, error } = await supabase
      .from('weather_cache')
      .select('*')
      .eq('city_code', cityCode)
      .eq('forecast_date', date)
      .single();

    if (error || !data) return null;
    return data;
  }

  private async saveWeatherCache(cityCode: string, date: string, weather: WeatherInfo) {
    const supabase = this.supabase;
    
    const { error } = await supabase
      .from('weather_cache')
      .upsert({
        city_code: cityCode,
        forecast_date: date,
        weather_data: weather,
        fetched_at: new Date().toISOString(),
      }, {
        onConflict: 'city_code,forecast_date',
      });

    if (error) {
      console.error('Failed to save weather cache:', error);
    }
  }

  private async fetchWeatherFromAPI(cityCode: string, targetDate: string): Promise<WeatherInfo> {
    const apiHost = this.configService.get<string>('qweather.apiHost');
    
    const response = await firstValueFrom(
      this.httpService.get(`https://${apiHost}/v7/weather/7d`, {
        params: { location: cityCode },
      }),
    );

    if (response.data.code !== '200') {
      throw new Error(`Weather API error: ${response.data.code}`);
    }

    const dayData = response.data.daily.find((d: any) => d.fxDate === targetDate);
    if (!dayData) {
      throw new Error(`No weather data for ${targetDate}`);
    }

    return {
      cityCode,
      forecastDate: dayData.fxDate,
      tempMax: parseFloat(dayData.tempMax),
      tempMin: parseFloat(dayData.tempMin),
      weatherDay: dayData.textDay,
      weatherNight: dayData.textNight,
      windDay: `${dayData.windDirDay} ${dayData.windScaleDay}级`,
      windNight: `${dayData.windDirNight} ${dayData.windScaleNight}级`,
      humidity: parseFloat(dayData.humidity),
      pressure: parseFloat(dayData.pressure),
      visibility: parseFloat(dayData.vis),
      uvIndex: parseInt(dayData.uvIndex),
      sunrise: dayData.sunrise,
      sunset: dayData.sunset,
      isCached: false,
    };
  }

  private generateDateRange(startDate: string, endDate: string): string[] {
    const dates: string[] = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      dates.push(d.toISOString().split('T')[0]);
    }
    
    return dates;
  }
}
