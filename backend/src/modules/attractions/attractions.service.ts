import { Injectable, NotFoundException, Inject } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
import { firstValueFrom } from 'rxjs';
import { SearchAttractionsDto } from './dto/attraction.dto';

@Injectable()
export class AttractionsService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
  ) {}

  async search(query: SearchAttractionsDto) {
    const supabase = this.supabase;
    const { keyword, city, category, page = 1, limit = 20 } = query;

    let dbQuery = supabase
      .from('attractions')
      .select('*', { count: 'exact' })
      .order('popularity_score', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (keyword) {
      dbQuery = dbQuery.or(`name.ilike.%${keyword}%,description.ilike.%${keyword}%`);
    }

    if (city) {
      dbQuery = dbQuery.eq('city', city);
    }

    if (category) {
      dbQuery = dbQuery.eq('category', category);
    }

    const { data, error, count } = await dbQuery;

    if (error) {
      throw new Error(`Failed to search attractions: ${error.message}`);
    }

    return {
      success: true,
      data: {
        items: data,
        total: count,
        page,
        limit,
      },
    };
  }

  async findOne(id: string) {
    const supabase = this.supabase;

    const { data, error } = await supabase
      .from('attractions')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) {
      throw new NotFoundException('景点不存在');
    }

    return {
      success: true,
      data,
    };
  }

  async getReviews(attractionId: string, options: { page: number; limit: number; sort: string }) {
    const supabase = this.supabase;
    const { page, limit, sort } = options;

    let dbQuery = supabase
      .from('reviews')
      .select(`
        *,
        user:profiles(username, avatar_url)
      `, { count: 'exact' })
      .eq('attraction_id', attractionId)
      .eq('status', 'active')
      .range((page - 1) * limit, page * limit - 1);

    // 排序
    switch (sort) {
      case 'rating':
        dbQuery = dbQuery.order('rating', { ascending: false });
        break;
      case 'helpful':
        dbQuery = dbQuery.order('helpful_count', { ascending: false });
        break;
      case 'newest':
      default:
        dbQuery = dbQuery.order('created_at', { ascending: false });
    }

    const { data, error, count } = await dbQuery;

    if (error) {
      throw new Error(`Failed to get reviews: ${error.message}`);
    }

    return {
      success: true,
      data: {
        items: data,
        total: count,
        page,
        limit,
      },
    };
  }

  async addFavorite(attractionId: string, userId: string) {
    const supabase = this.supabase;

    const { error } = await supabase
      .from('favorites')
      .insert({
        user_id: userId,
        attraction_id: attractionId,
      });

    if (error) {
      if (error.message.includes('unique constraint')) {
        return {
          success: true,
          message: '已经收藏过该景点',
        };
      }
      throw new Error(`Failed to add favorite: ${error.message}`);
    }

    return {
      success: true,
      message: '收藏成功',
    };
  }

  // 从高德地图搜索POI并同步到数据库
  async syncFromAmap(keyword: string, city: string) {
    const amapKey = this.configService.get<string>('amap.key');
    const supabase = this.supabase;

    try {
      const response = await firstValueFrom(
        this.httpService.get('https://restapi.amap.com/v3/place/text', {
          params: {
            key: amapKey,
            keywords: keyword,
            city,
            offset: 20,
            page: 1,
          },
        }),
      );

      if (response.data.status !== '1') {
        throw new Error(`Amap API error: ${response.data.info}`);
      }

      const pois = response.data.pois || [];
      const attractions = pois.map((poi: any) => ({
        name: poi.name,
        city: poi.cityname,
        district: poi.adname,
        address: poi.address,
        longitude: parseFloat(poi.location.split(',')[0]),
        latitude: parseFloat(poi.location.split(',')[1]),
        category: poi.type.split(';')[0],
        tags: poi.type.split(';'),
        open_time: poi.biz_ext?.open_time,
        rating: parseFloat(poi.biz_ext?.rating) || 0,
      }));

      // 批量插入数据库
      const { error } = await supabase
        .from('attractions')
        .upsert(attractions, { onConflict: 'name,city' });

      if (error) {
        throw new Error(`Failed to sync attractions: ${error.message}`);
      }

      return {
        success: true,
        data: {
          synced: attractions.length,
          items: attractions,
        },
      };
    } catch (error) {
      throw new Error(`Sync failed: ${error.message}`);
    }
  }
}
