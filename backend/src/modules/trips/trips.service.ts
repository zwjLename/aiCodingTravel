import { Injectable, NotFoundException, ForbiddenException, Inject } from '@nestjs/common';
import { SupabaseClient } from '@supabase/supabase-js';
import { UpdateTripDto, TripListQueryDto } from './dto/trip.dto';
import { mockTripStore } from './mock-trip.store';

@Injectable()
export class TripsService {
  private readonly isMockMode: boolean;

  constructor(@Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient) {
    this.isMockMode = !process.env.SUPABASE_URL || process.env.SUPABASE_URL === 'your_supabase_url';
  }

  async findAll(userId: string, query: TripListQueryDto) {
    if (this.isMockMode) {
      return this.mockFindAll(userId, query);
    }

    const supabase = this.supabase;
    const { page = 1, limit = 10, status } = query;

    let dbQuery = supabase
      .from('trips')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .range((page - 1) * limit, page * limit - 1);

    if (status) {
      dbQuery = dbQuery.eq('status', status);
    }

    const { data, error, count } = await dbQuery;

    if (error) {
      const fallback = this.mockFindAll(userId, query);
      return fallback;
    }

    const mockItems = Array.from(mockTripStore.values())
      .map((record) => record.trip)
      .filter((trip) => trip.user_id === userId)
      .filter((trip) => !status || trip.status === status);

    const merged = [...mockItems, ...(data || [])].sort(
      (a, b) => Date.parse(b.created_at || '') - Date.parse(a.created_at || '')
    );
    const pagedItems = merged.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: {
        items: pagedItems,
        total: merged.length,
        page,
        limit,
      },
    };
  }

  async findOne(id: string, userId: string) {
    if (this.isMockMode) {
      return this.mockFindOne(id, userId);
    }

    if (mockTripStore.has(id)) {
      return this.mockFindOne(id, userId);
    }

    const supabase = this.supabase;

    // 获取行程基本信息
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .select('*')
      .eq('id', id)
      .single();

    if (tripError || !trip) {
      throw new NotFoundException('行程不存在');
    }

    // 检查权限
    if (trip.user_id !== userId && !trip.is_public) {
      throw new ForbiddenException('无权访问此行程');
    }

    // 获取行程景点安排
    const { data: tripAttractions, error: taError } = await supabase
      .from('trip_attractions')
      .select(`
        *,
        attraction:attractions(*)
      `)
      .eq('trip_id', id)
      .order('day_number', { ascending: true })
      .order('order_index', { ascending: true });

    if (taError) {
      throw new Error(`Failed to fetch trip attractions: ${taError.message}`);
    }

    // 获取交通信息
    const { data: transports, error: transportError } = await supabase
      .from('transports')
      .select('*')
      .eq('trip_id', id)
      .order('day_number', { ascending: true });

    if (transportError) {
      throw new Error(`Failed to fetch transports: ${transportError.message}`);
    }

    return {
      success: true,
      data: {
        trip,
        attractions: tripAttractions.map((ta) => ({
          id: ta.id,
          trip_id: ta.trip_id,
          attraction_id: ta.attraction_id,
          day_number: ta.day_number,
          order_index: ta.order_index,
          planned_duration: ta.duration,
          recommendation_reason: ta.recommendation_reason,
          date: ta.date,
          start_time: ta.start_time,
          end_time: ta.end_time,
          status: ta.status,
          attraction: ta.attraction,
        })),
        transports,
        weatherForecasts: [],
      },
    };
  }

  async update(id: string, userId: string, updateTripDto: UpdateTripDto) {
    if (this.isMockMode) {
      return this.mockUpdate(id, userId, updateTripDto);
    }

    const supabase = this.supabase;

    // 检查行程所有权
    const { data: existingTrip, error: checkError } = await supabase
      .from('trips')
      .select('user_id')
      .eq('id', id)
      .single();

    if (checkError || !existingTrip) {
      throw new NotFoundException('行程不存在');
    }

    if (existingTrip.user_id !== userId) {
      throw new ForbiddenException('无权修改此行程');
    }

    const { data, error } = await supabase
      .from('trips')
      .update({
        ...updateTripDto,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id)
      .select()
      .single();

    if (error) {
      throw new Error(`Failed to update trip: ${error.message}`);
    }

    return {
      success: true,
      data,
    };
  }

  async remove(id: string, userId: string) {
    if (this.isMockMode) {
      return this.mockRemove(id, userId);
    }

    const supabase = this.supabase;

    // 检查行程所有权
    const { data: existingTrip, error: checkError } = await supabase
      .from('trips')
      .select('user_id')
      .eq('id', id)
      .single();

    if (checkError || !existingTrip) {
      throw new NotFoundException('行程不存在');
    }

    if (existingTrip.user_id !== userId) {
      throw new ForbiddenException('无权删除此行程');
    }

    const { error } = await supabase.from('trips').delete().eq('id', id);

    if (error) {
      throw new Error(`Failed to delete trip: ${error.message}`);
    }

    return {
      success: true,
      message: '行程已删除',
    };
  }

  private organizeTripDays(tripAttractions: any[], transports: any[]) {
    const daysMap = new Map();

    // 按天分组景点
    tripAttractions.forEach((ta) => {
      const dayNum = ta.day_number;
      if (!daysMap.has(dayNum)) {
        daysMap.set(dayNum, {
          dayNumber: dayNum,
          date: ta.date,
          attractions: [],
        });
      }
      daysMap.get(dayNum).attractions.push({
        id: ta.attraction.id,
        name: ta.attraction.name,
        startTime: ta.start_time,
        endTime: ta.end_time,
        duration: ta.duration,
        recommendationReason: ta.recommendation_reason,
        userNotes: ta.user_notes,
        status: ta.status,
        attraction: ta.attraction,
      });
    });

    // 添加交通信息
    transports.forEach((transport) => {
      const dayNum = transport.day_number;
      if (daysMap.has(dayNum)) {
        const day = daysMap.get(dayNum);
        if (!day.transports) {
          day.transports = [];
        }
        day.transports.push(transport);
      }
    });

    return Array.from(daysMap.values()).sort((a, b) => a.dayNumber - b.dayNumber);
  }

  private mockFindAll(userId: string, query: TripListQueryDto) {
    const { page = 1, limit = 10, status } = query;
    const items = Array.from(mockTripStore.values())
      .map((record) => record.trip)
      .filter((trip) => trip.user_id === userId)
      .filter((trip) => !status || trip.status === status)
      .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
    const pagedItems = items.slice((page - 1) * limit, page * limit);

    return {
      success: true,
      data: {
        items: pagedItems,
        total: items.length,
        page,
        limit,
      },
    };
  }

  private mockFindOne(id: string, userId: string) {
    const record = mockTripStore.get(id);

    if (!record) {
      throw new NotFoundException('行程不存在');
    }

    const { trip, attractions, transports, weatherForecasts } = record;

    if (trip.user_id !== userId && !trip.is_public) {
      throw new ForbiddenException('无权访问此行程');
    }

    return {
      success: true,
      data: {
        trip,
        attractions,
        transports,
        weatherForecasts,
      },
    };
  }

  private mockUpdate(id: string, userId: string, updateTripDto: UpdateTripDto) {
    const record = mockTripStore.get(id);

    if (!record) {
      throw new NotFoundException('行程不存在');
    }

    const { trip } = record;

    if (trip.user_id !== userId) {
      throw new ForbiddenException('无权修改此行程');
    }

    const updatedTrip = {
      ...trip,
      ...updateTripDto,
      updated_at: new Date().toISOString(),
    };

    mockTripStore.set(id, {
      ...record,
      trip: updatedTrip,
    });

    return {
      success: true,
      data: updatedTrip,
    };
  }

  private mockRemove(id: string, userId: string) {
    const record = mockTripStore.get(id);

    if (!record) {
      throw new NotFoundException('行程不存在');
    }

    const { trip } = record;

    if (trip.user_id !== userId) {
      throw new ForbiddenException('无权删除此行程');
    }

    mockTripStore.delete(id);

    return {
      success: true,
      message: '行程已删除',
    };
  }
}
