import { Injectable, Inject } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { SupabaseClient } from '@supabase/supabase-js';
import Redis from 'ioredis';
import { firstValueFrom } from 'rxjs';
import { GenerateTripDto } from './dto/trip.dto';
import { TripsService } from './trips.service';
import { mockTripStore } from './mock-trip.store';

@Injectable()
export class TripGenerationService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
    private readonly tripsService: TripsService,
    @Inject('SUPABASE_CLIENT') private readonly supabase: SupabaseClient,
    @Inject('REDIS_CLIENT') private readonly redis: Redis,
  ) {}

  async generateTrip(generateTripDto: GenerateTripDto, userId: string) {
    const isMockMode =
      !this.configService.get<string>('supabase.url') ||
      this.configService.get<string>('supabase.url') === 'your_supabase_url';

    if (isMockMode) {
      return this.generateMockTrip(generateTripDto, userId);
    }

    try {
      const supabase = this.supabase;

      // 1. 获取天气数据
      const weatherData = await this.getWeatherData(
        generateTripDto.destinationCode,
        generateTripDto.startDate,
        generateTripDto.endDate,
      );

      // 2. 搜索目的地景点
      const attractions = await this.searchAttractions(generateTripDto.destination);

      // 3. 调用LLM生成行程规划
      const itineraryPlan = await this.generateItineraryWithLLM(
        generateTripDto,
        attractions,
        weatherData,
      );

      // 4. 计算景点间交通
      const transports = await this.calculateTransports(itineraryPlan);

      // 5. 保存行程到数据库
      const trip = await this.saveTrip(generateTripDto, userId, itineraryPlan, transports);

      return {
        success: true,
        data: trip,
      };
    } catch (error) {
      console.warn('Trip generation fell back to mock mode:', error instanceof Error ? error.message : error);
      return this.generateMockTrip(generateTripDto, userId);
    }
  }

  async generateExistingTrip(id: string, userId: string) {
    return this.tripsService.findOne(id, userId);
  }

  async regenerateDay(id: string, userId: string, dayNumber: number) {
    const record = mockTripStore.get(id);

    if (record) {
      const catalog = this.buildMockAttractionCatalog(record.trip.destination);
      const dayDate = this.getDateByOffset(record.trip.start_date, dayNumber - 1);
      const updatedDayAttractions = this.buildMockDayAttractions({
        tripId: id,
        dayNumber,
        date: dayDate,
        destination: record.trip.destination,
        travelStyles: record.trip.travel_styles || [],
        catalog,
        seedOffset: dayNumber * 2,
      });
      const remainingAttractions = record.attractions.filter(
        (item) => item.day_number !== dayNumber
      );
      const nextAttractions = [...remainingAttractions, ...updatedDayAttractions].sort((a, b) => {
        if (a.day_number === b.day_number) {
          return a.order_index - b.order_index;
        }
        return a.day_number - b.day_number;
      });
      const nextTransports = this.buildMockTransports(id, nextAttractions);
      const nextWeatherForecasts = record.weatherForecasts.map((item, index) =>
        index === dayNumber - 1
          ? {
              ...item,
              weather_data: this.buildWeatherData(dayNumber + 2),
              updated_at: new Date().toISOString(),
            }
          : item
      );

      mockTripStore.set(id, {
        ...record,
        attractions: nextAttractions,
        transports: nextTransports,
        weatherForecasts: nextWeatherForecasts,
      });
    }

    const trip = await this.tripsService.findOne(id, userId);
    return {
      ...trip,
      message: `第${dayNumber}天已重新生成`,
    };
  }

  private async getWeatherData(cityCode: string, startDate: string, endDate: string) {
    // 从Redis缓存或API获取天气数据
    const cacheKey = `weather:${cityCode}:${startDate}:${endDate}`;
    
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    // 调用天气服务获取数据
    const weatherData = await this.fetchWeatherFromAPI(cityCode, startDate, endDate);
    
    // 缓存2小时
    await this.redis.setex(cacheKey, 7200, JSON.stringify(weatherData));
    
    return weatherData;
  }

  private async fetchWeatherFromAPI(cityCode: string, startDate: string, endDate: string) {
    const apiHost = this.configService.get<string>('qweather.apiHost');
    
    try {
      const response = await firstValueFrom(
        this.httpService.get(`https://${apiHost}/v7/weather/7d`, {
          params: { location: cityCode },
        }),
      );

      if (response.data.code === '200') {
        return response.data.daily;
      }
      return [];
    } catch (error) {
      console.error('Failed to fetch weather:', error);
      return [];
    }
  }

  private async searchAttractions(destination: string) {
    const supabase = this.supabase;
    
    const { data, error } = await supabase
      .from('attractions')
      .select('*')
      .eq('city', destination)
      .order('popularity_score', { ascending: false })
      .limit(50);

    if (error) {
      console.error('Failed to search attractions:', error);
      return [];
    }

    return data || [];
  }

  private async generateItineraryWithLLM(
    params: GenerateTripDto,
    attractions: any[],
    weatherData: any[],
  ) {
    const llmBaseUrl = this.configService.get<string>('llm.baseUrl');
    const llmApiKey = this.configService.get<string>('llm.apiKey');
    const llmModel = this.configService.get<string>('llm.model');

    const prompt = this.buildItineraryPrompt(params, attractions, weatherData);

    try {
      const response = await firstValueFrom(
        this.httpService.post(
          `${llmBaseUrl}/v1/chat/completions`,
          {
            model: llmModel,
            messages: [
              {
                role: 'system',
                content: '你是一个专业的旅行规划师，擅长根据用户需求、天气情况和景点特色制定详细的旅行计划。',
              },
              { role: 'user', content: prompt },
            ],
            temperature: 0.7,
            max_tokens: 4000,
          },
          {
            headers: { Authorization: `Bearer ${llmApiKey}` },
          },
        ),
      );

      const content = response.data.choices[0].message.content;
      return this.parseItineraryResponse(content);
    } catch (error) {
      console.error('LLM generation failed:', error);
      // 返回默认规划
      return this.generateDefaultItinerary(params, attractions);
    }
  }

  private buildItineraryPrompt(
    params: GenerateTripDto,
    attractions: any[],
    weatherData: any[],
  ): string {
    return `
请为以下旅行需求制定详细的行程规划：

【目的地】${params.destination}
【日期】${params.startDate} 至 ${params.endDate}
【旅行风格】${params.travelStyles.join(', ')}
【出行人数】${params.travelerCount}人

【可选景点】
${attractions.map(a => `- ${a.name}: ${a.description?.substring(0, 50) || '暂无描述'} (评分: ${a.rating})`).join('\n')}

【天气预报】
${weatherData.map(w => `- ${w.fxDate}: ${w.textDay}, ${w.tempMin}°C ~ ${w.tempMax}°C`).join('\n')}

请按以下JSON格式返回行程规划：
{
  "days": [
    {
      "dayNumber": 1,
      "date": "2024-01-15",
      "attractions": [
        {
          "attractionId": "景点ID",
          "startTime": "09:00",
          "endTime": "12:00",
          "recommendationReason": "推荐理由"
        }
      ]
    }
  ]
}
`;
  }

  private parseItineraryResponse(content: string): any {
    try {
      // 尝试从响应中提取JSON
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      return null;
    } catch (error) {
      console.error('Failed to parse LLM response:', error);
      return null;
    }
  }

  private generateDefaultItinerary(params: GenerateTripDto, attractions: any[]): any {
    const days = [];
    const start = new Date(params.startDate);
    const end = new Date(params.endDate);
    const dayCount = Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;

    for (let i = 0; i < dayCount; i++) {
      const currentDate = new Date(start);
      currentDate.setDate(start.getDate() + i);
      
      const dayAttractions = attractions
        .slice(i * 3, (i + 1) * 3)
        .map((attr, index) => ({
          attractionId: attr.id,
          startTime: `${9 + index * 3}:00`,
          endTime: `${12 + index * 3}:00`,
          recommendationReason: `${attr.name}是${params.destination}的热门景点，值得一游。`,
        }));

      days.push({
        dayNumber: i + 1,
        date: currentDate.toISOString().split('T')[0],
        attractions: dayAttractions,
      });
    }

    return { days };
  }

  private async calculateTransports(itineraryPlan: any) {
    const amapKey = this.configService.get<string>('amap.key');
    const transports = [];

    // 这里可以实现高德地图路线规划
    // 简化版本：返回空数组，后续实现
    
    return transports;
  }

  private async saveTrip(
    params: GenerateTripDto,
    userId: string,
    itineraryPlan: any,
    transports: any[],
  ) {
    const supabase = this.supabase;

    // 1. 创建行程主记录
    const { data: trip, error: tripError } = await supabase
      .from('trips')
      .insert({
        user_id: userId,
        title: `${params.destination}${this.getDayCount(params.startDate, params.endDate)}日游`,
        destination: params.destination,
        destination_code: params.destinationCode,
        start_date: params.startDate,
        end_date: params.endDate,
        travel_styles: params.travelStyles,
        traveler_count: params.travelerCount || 1,
        total_budget: params.budget,
        status: 'planning',
      })
      .select()
      .single();

    if (tripError) {
      throw new Error(`Failed to create trip: ${tripError.message}`);
    }

    // 2. 保存行程景点安排
    const tripAttractions = [];
    for (const day of itineraryPlan.days) {
      for (let i = 0; i < day.attractions.length; i++) {
        const attr = day.attractions[i];
        tripAttractions.push({
          trip_id: trip.id,
          attraction_id: attr.attractionId,
          day_number: day.dayNumber,
          order_index: i,
          start_time: attr.startTime,
          end_time: attr.endTime,
          duration: this.calculateDuration(attr.startTime, attr.endTime),
          recommendation_reason: attr.recommendationReason,
        });
      }
    }

    const { error: taError } = await supabase
      .from('trip_attractions')
      .insert(tripAttractions);

    if (taError) {
      console.error('Failed to save trip attractions:', taError);
    }

    // 3. 保存交通信息
    if (transports.length > 0) {
      const transportsWithTripId = transports.map(t => ({
        ...t,
        trip_id: trip.id,
      }));
      
      const { error: transportError } = await supabase
        .from('transports')
        .insert(transportsWithTripId);

      if (transportError) {
        console.error('Failed to save transports:', transportError);
      }
    }

    return trip;
  }

  private getDayCount(startDate: string, endDate: string): number {
    const start = new Date(startDate);
    const end = new Date(endDate);
    return Math.ceil((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  }

  private calculateDuration(startTime: string, endTime: string): number {
    const [startHour, startMin] = startTime.split(':').map(Number);
    const [endHour, endMin] = endTime.split(':').map(Number);
    return (endHour - startHour) * 60 + (endMin - startMin);
  }

  private generateMockTrip(generateTripDto: GenerateTripDto, userId: string) {
    const id = `mock-trip-${Date.now()}`;
    const record = this.buildMockTripRecord(generateTripDto, userId, id);

    mockTripStore.set(id, record);

    return {
      success: true,
      data: record.trip,
    };
  }

  private buildMockTripRecord(generateTripDto: GenerateTripDto, userId: string, id: string) {
    const dayCount = this.getDayCount(generateTripDto.startDate, generateTripDto.endDate);
    const now = new Date().toISOString();
    const catalog = this.buildMockAttractionCatalog(generateTripDto.destination);
    const attractions = this.buildMockTripAttractions(
      id,
      generateTripDto.destination,
      generateTripDto.travelStyles,
      generateTripDto.startDate,
      generateTripDto.endDate,
      catalog
    );
    const transports = this.buildMockTransports(id, attractions);
    const weatherForecasts = this.buildMockWeatherForecasts(
      id,
      generateTripDto.destination,
      generateTripDto.destinationCode,
      generateTripDto.startDate,
      generateTripDto.endDate
    );

    return {
      trip: {
        id,
        user_id: userId,
        title: `${generateTripDto.destination}${dayCount}日游`,
        destination: generateTripDto.destination,
        destination_code: generateTripDto.destinationCode,
        start_date: generateTripDto.startDate,
        end_date: generateTripDto.endDate,
        travel_styles: generateTripDto.travelStyles,
        budget_level: '舒适',
        total_days: dayCount,
        traveler_count: generateTripDto.travelerCount || 1,
        total_budget: generateTripDto.budget,
        status: 'completed',
        created_at: now,
        updated_at: now,
      },
      attractions,
      transports,
      weatherForecasts,
    };
  }

  private buildMockAttractionCatalog(destination: string) {
    const normalizedDestination = destination.trim();
    const presets: Record<string, any[]> = {
      杭州: [
        { id: 'hz-west-lake', name: '西湖', category: '自然风光', description: '杭州代表性湖景，适合轻松漫步与拍照。', recommended_duration: 180, rating: 4.9, review_count: 12800, location: '杭州市西湖区', best_visit_time: '09:00-17:00' },
        { id: 'hz-lingyin', name: '灵隐寺', category: '文化历史', description: '古刹清幽，适合感受杭州人文底蕴。', recommended_duration: 120, rating: 4.8, review_count: 8600, location: '杭州市西湖区灵隐路', best_visit_time: '08:30-16:30' },
        { id: 'hz-hefang', name: '河坊街', category: '美食探索', description: '适合边走边吃，体验本地小吃与夜间氛围。', recommended_duration: 120, rating: 4.6, review_count: 9300, location: '杭州市上城区', best_visit_time: '16:00-21:00' },
        { id: 'hz-xixi', name: '西溪湿地', category: '自然风光', description: '适合慢节奏游玩，亲近湿地生态。', recommended_duration: 180, rating: 4.7, review_count: 6200, location: '杭州市西湖区', best_visit_time: '09:00-16:30' },
        { id: 'hz-longjing', name: '龙井村', category: '冷门小众', description: '适合喝茶、看茶园和感受山野风光。', recommended_duration: 120, rating: 4.7, review_count: 4100, location: '杭州市西湖区', best_visit_time: '10:00-16:00' },
        { id: 'hz-qiantang', name: '钱江新城城市阳台', category: '摄影打卡', description: '适合傍晚看江景和城市夜景。', recommended_duration: 90, rating: 4.6, review_count: 3800, location: '杭州市上城区', best_visit_time: '18:00-21:00' },
        { id: 'hz-liulang', name: '柳浪闻莺', category: 'citywalk', description: '适合轻松散步，节奏舒缓。', recommended_duration: 90, rating: 4.5, review_count: 3200, location: '杭州市西湖区', best_visit_time: '09:00-17:00' },
        { id: 'hz-songcheng', name: '宋城', category: '文化历史', description: '适合体验主题演艺与宋韵文化。', recommended_duration: 180, rating: 4.5, review_count: 5400, location: '杭州市西湖区', best_visit_time: '13:00-20:00' },
      ],
      北京: [
        { id: 'bj-gugong', name: '故宫', category: '文化历史', description: '经典必游，适合深度感受古都文化。', recommended_duration: 210, rating: 4.9, review_count: 22000, location: '北京市东城区', best_visit_time: '08:30-16:30' },
        { id: 'bj-jingshan', name: '景山公园', category: '摄影打卡', description: '适合俯瞰故宫中轴线。', recommended_duration: 90, rating: 4.7, review_count: 7800, location: '北京市西城区', best_visit_time: '09:00-18:00' },
        { id: 'bj-hutong', name: '什刹海胡同', category: 'citywalk', description: '适合慢走体验北京老城生活。', recommended_duration: 150, rating: 4.7, review_count: 6500, location: '北京市西城区', best_visit_time: '14:00-20:00' },
        { id: 'bj-guomao', name: '国贸CBD观景', category: '摄影打卡', description: '现代都市氛围浓厚，适合夜景。', recommended_duration: 90, rating: 4.5, review_count: 2100, location: '北京市朝阳区', best_visit_time: '18:00-21:00' },
        { id: 'bj-yiheyuan', name: '颐和园', category: '自然风光', description: '适合大半天游览园林湖景。', recommended_duration: 180, rating: 4.8, review_count: 9800, location: '北京市海淀区', best_visit_time: '09:00-17:00' },
        { id: 'bj-qianmen', name: '前门大街', category: '美食探索', description: '适合体验老字号与夜游。', recommended_duration: 120, rating: 4.6, review_count: 5300, location: '北京市东城区', best_visit_time: '17:00-21:00' },
      ],
    };
    const presetKey = Object.keys(presets).find((key) => normalizedDestination.includes(key));

    if (presetKey) {
      return presets[presetKey].map((item, index) => ({
        ...item,
        address: item.location,
        ...this.getMockAttractionCoordinate(normalizedDestination, index),
      }));
    }

    return [
      { id: `${normalizedDestination}-landmark`, name: `${normalizedDestination}城市地标`, category: '摄影打卡', description: `适合快速了解${normalizedDestination}城市风貌。`, recommended_duration: 90, rating: 4.6, review_count: 1800, location: normalizedDestination, best_visit_time: '09:00-18:00' },
      { id: `${normalizedDestination}-museum`, name: `${normalizedDestination}博物馆`, category: '文化历史', description: `适合系统了解${normalizedDestination}的人文故事。`, recommended_duration: 120, rating: 4.5, review_count: 950, location: normalizedDestination, best_visit_time: '10:00-17:00' },
      { id: `${normalizedDestination}-oldstreet`, name: `${normalizedDestination}老街`, category: '美食探索', description: `边走边吃，体验${normalizedDestination}本地烟火气。`, recommended_duration: 120, rating: 4.6, review_count: 1320, location: normalizedDestination, best_visit_time: '16:00-21:00' },
      { id: `${normalizedDestination}-park`, name: `${normalizedDestination}城市公园`, category: '自然风光', description: `适合放松散步，感受城市绿意。`, recommended_duration: 90, rating: 4.4, review_count: 860, location: normalizedDestination, best_visit_time: '09:00-17:00' },
      { id: `${normalizedDestination}-art`, name: `${normalizedDestination}艺术中心`, category: 'citywalk', description: `适合轻松逛展与打卡。`, recommended_duration: 90, rating: 4.4, review_count: 620, location: normalizedDestination, best_visit_time: '11:00-18:00' },
      { id: `${normalizedDestination}-night`, name: `${normalizedDestination}夜景广场`, category: '情侣浪漫', description: `适合夜游和拍摄城市灯光。`, recommended_duration: 90, rating: 4.5, review_count: 760, location: normalizedDestination, best_visit_time: '18:30-22:00' },
      { id: `${normalizedDestination}-market`, name: `${normalizedDestination}特色市集`, category: '冷门小众', description: `适合体验更在地的生活场景。`, recommended_duration: 90, rating: 4.3, review_count: 510, location: normalizedDestination, best_visit_time: '10:00-19:00' },
      { id: `${normalizedDestination}-lake`, name: `${normalizedDestination}湖滨步道`, category: '休闲度假', description: `适合傍晚散步，行程节奏舒缓。`, recommended_duration: 90, rating: 4.5, review_count: 690, location: normalizedDestination, best_visit_time: '17:00-20:00' },
    ].map((item, index) => ({
      ...item,
      address: item.location,
      ...this.getMockAttractionCoordinate(normalizedDestination, index),
    }));
  }

  private buildMockTripAttractions(
    tripId: string,
    destination: string,
    travelStyles: string[],
    startDate: string,
    endDate: string,
    catalog: any[]
  ) {
    const dayCount = this.getDayCount(startDate, endDate);
    const items: any[] = [];

    for (let dayIndex = 0; dayIndex < dayCount; dayIndex++) {
      const dayNumber = dayIndex + 1;
      const date = this.getDateByOffset(startDate, dayIndex);
      items.push(
        ...this.buildMockDayAttractions({
          tripId,
          dayNumber,
          date,
          destination,
          travelStyles,
          catalog,
          seedOffset: dayIndex,
        })
      );
    }

    return items;
  }

  private buildMockDayAttractions({
    tripId,
    dayNumber,
    date,
    destination,
    travelStyles,
    catalog,
    seedOffset,
  }: {
    tripId: string
    dayNumber: number
    date: string
    destination: string
    travelStyles: string[]
    catalog: any[]
    seedOffset: number
  }) {
    const rotatedCatalog = Array.from({ length: catalog.length }, (_, index) => {
      return catalog[(seedOffset * 2 + index) % catalog.length];
    });
    const slots = [
      {
        label: '上午',
        startTime: '09:00',
        endTime: '11:30',
        preferredCategories: ['自然风光', '文化历史', '冷门小众'],
      },
      {
        label: '中午',
        startTime: '12:30',
        endTime: '15:00',
        preferredCategories: ['美食探索', 'citywalk', '文化历史'],
      },
      {
        label: '晚上',
        startTime: '18:00',
        endTime: '20:30',
        preferredCategories: ['摄影打卡', '情侣浪漫', '美食探索', '休闲度假', 'citywalk'],
      },
    ];
    const usedIds = new Set<string>();

    return slots.map((slot, index) => {
      const attraction = this.pickAttractionForSlot(rotatedCatalog, slot.preferredCategories, usedIds);

      usedIds.add(attraction.id);

      return {
      id: `trip-attraction-${tripId}-${dayNumber}-${index + 1}`,
      trip_id: tripId,
      attraction_id: attraction.id,
      day_number: dayNumber,
      date,
      order_index: index,
      planned_duration: this.calculateDuration(slot.startTime, slot.endTime),
      recommendation_reason: this.buildRecommendationReason(
        attraction,
        destination,
        travelStyles,
        dayNumber,
        slot.label
      ),
      start_time: slot.startTime,
      end_time: slot.endTime,
      status: 'planned',
      attraction,
      };
    });
  }

  private buildMockTransports(tripId: string, attractions: any[]) {
    const transports: any[] = [];
    const grouped = new Map<number, any[]>();

    attractions.forEach((item) => {
      if (!grouped.has(item.day_number)) {
        grouped.set(item.day_number, []);
      }
      grouped.get(item.day_number)?.push(item);
    });

    grouped.forEach((dayItems, dayNumber) => {
      const sorted = [...dayItems].sort((a, b) => a.order_index - b.order_index);

      for (let index = 0; index < sorted.length - 1; index++) {
        const current = sorted[index];
        const next = sorted[index + 1];
        const transportType = this.getTransportType(dayNumber, index);
        const duration = transportType === '步行' ? 18 : transportType === '地铁' ? 28 : 22;

        transports.push({
          id: `transport-${tripId}-${dayNumber}-${index + 1}`,
          trip_id: tripId,
          from_attraction_id: current.attraction_id,
          to_attraction_id: next.attraction_id,
          transport_type: transportType,
          duration,
          distance: duration < 20 ? 1.2 : duration < 25 ? 4.5 : 7.8,
          route_info: `${current.attraction.name}前往${next.attraction.name}`,
          route_details: {
            path:
              current.attraction.longitude &&
              current.attraction.latitude &&
              next.attraction.longitude &&
              next.attraction.latitude
                ? [
                    [current.attraction.longitude, current.attraction.latitude],
                    [next.attraction.longitude, next.attraction.latitude],
                  ]
                : undefined,
          },
          from_attraction: current.attraction,
          to_attraction: next.attraction,
        });
      }
    });

    return transports;
  }

  private buildMockWeatherForecasts(
    tripId: string,
    destination: string,
    destinationCode: string,
    startDate: string,
    endDate: string
  ) {
    const dayCount = this.getDayCount(startDate, endDate);
    const now = new Date().toISOString();

    return Array.from({ length: dayCount }, (_, index) => ({
      id: `weather-${tripId}-${index + 1}`,
      location: destination,
      location_id: destinationCode,
      forecast_date: this.getDateByOffset(startDate, index),
      weather_data: this.buildWeatherData(index),
      created_at: now,
      updated_at: now,
    }));
  }

  private buildWeatherData(index: number) {
    const presets = [
      { textDay: '晴', textNight: '晴', tempMin: 18, tempMax: 26 },
      { textDay: '多云', textNight: '多云', tempMin: 17, tempMax: 24 },
      { textDay: '阴', textNight: '多云', tempMin: 16, tempMax: 23 },
      { textDay: '小雨', textNight: '阴', tempMin: 15, tempMax: 21 },
      { textDay: '晴', textNight: '晴', tempMin: 19, tempMax: 27 },
    ];
    const selected = presets[index % presets.length];

    return {
      ...selected,
      humidity: 62,
      windScale: '2-3级',
      precip: selected.textDay.includes('雨') ? 0.8 : 0,
      uvIndex: selected.textDay === '晴' ? 6 : 3,
    };
  }

  private buildRecommendationReason(
    attraction: any,
    destination: string,
    travelStyles: string[],
    dayNumber: number,
    timeSlot: string
  ) {
    const preferredStyle = travelStyles[0] || 'citywalk';
    const styleNarrative = this.getStyleNarrative(preferredStyle);

    if (timeSlot === '上午') {
      return `第${dayNumber}天上午先去${attraction.name}，这一段节奏相对从容，适合慢慢进入旅行状态。${attraction.description}${styleNarrative}`;
    }

    if (timeSlot === '中午') {
      return `中午安排在${attraction.name}，方便把逛景点和午餐、休息串在一起，整体不会太赶。这里很适合继续感受${destination}的在地氛围，行程体验更连贯。${styleNarrative}`;
    }

    return `晚上推荐收在${attraction.name}，这个时段氛围更好，适合散步、看夜景或放松收尾，让第${dayNumber}天有一个更舒服的结束。${styleNarrative}`;
  }

  private getTransportType(dayNumber: number, index: number) {
    const transportTypes = ['步行', '地铁', '出租车', '公交'];
    return transportTypes[(dayNumber + index) % transportTypes.length];
  }

  private pickAttractionForSlot(catalog: any[], preferredCategories: string[], usedIds: Set<string>) {
    const matched = catalog.find(
      (item) => !usedIds.has(item.id) && preferredCategories.includes(item.category)
    );

    if (matched) {
      return matched;
    }

    return catalog.find((item) => !usedIds.has(item.id)) || catalog[0];
  }

  private getStyleNarrative(style: string) {
    const narratives: Record<string, string> = {
      citywalk: ' 这样的安排更适合边走边看，把城市纹理和街区细节慢慢逛出来。',
      美食探索: ' 途中也更方便顺带安排本地小吃或正餐，吃玩结合会更自然。',
      文化历史: ' 对想看城市故事和人文底蕴的人来说，这样的顺序会更有层次。',
      自然风光: ' 这样排下来不会太疲惫，也能把景色最好看的时段利用起来。',
      摄影打卡: ' 光线和场景会更合适一些，拍照出片也更稳定。',
      冷门小众: ' 这样能避开过于拥挤的节奏，更容易感受到目的地本身的松弛感。',
      休闲度假: ' 整体会偏放松，不会把一天塞得太满，更适合慢慢玩。',
      情侣浪漫: ' 这个时段的氛围感会更强，适合慢慢逛、慢慢感受。',
      亲子游: ' 节奏更平缓，也更方便兼顾休息和补给。',
      特种兵打卡: ' 行程衔接会更顺一些，能在有限时间里覆盖更多亮点。',
    };

    return narratives[style] || ' 这样的安排能让一天的游玩节奏更自然，也更容易玩得舒服。';
  }

  private getMockAttractionCoordinate(destination: string, index: number) {
    const base = this.getMockCityCenter(destination);
    const offsets = [
      [0.012, 0.006],
      [-0.008, 0.01],
      [0.006, -0.004],
      [-0.012, -0.006],
      [0.016, -0.01],
      [-0.015, 0.004],
      [0.004, 0.015],
      [-0.004, -0.014],
    ];
    const [lngOffset, latOffset] = offsets[index % offsets.length];

    return {
      longitude: Number((base.longitude + lngOffset).toFixed(6)),
      latitude: Number((base.latitude + latOffset).toFixed(6)),
    };
  }

  private getMockCityCenter(destination: string) {
    if (destination.includes('杭州')) {
      return { longitude: 120.15507, latitude: 30.274084 };
    }

    if (destination.includes('北京')) {
      return { longitude: 116.407526, latitude: 39.90403 };
    }

    if (destination.includes('上海')) {
      return { longitude: 121.473701, latitude: 31.230416 };
    }

    if (destination.includes('广州')) {
      return { longitude: 113.264385, latitude: 23.129112 };
    }

    if (destination.includes('深圳')) {
      return { longitude: 114.057868, latitude: 22.543099 };
    }

    return { longitude: 120.15507, latitude: 30.274084 };
  }

  private getDateByOffset(startDate: string, offset: number) {
    const date = new Date(startDate);
    date.setDate(date.getDate() + offset);
    return date.toISOString().split('T')[0];
  }
}
