import { Injectable } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { PlanRouteDto } from './dto/route.dto';

@Injectable()
export class RoutesService {
  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {}

  async planRoute(query: PlanRouteDto) {
    const amapKey = this.configService.get<string>('amap.key');
    const { fromLat, fromLng, toLat, toLng, mode } = query;

    const origin = `${fromLng},${fromLat}`;
    const destination = `${toLng},${toLat}`;

    let url: string;
    let params: any = {
      key: amapKey,
      origin,
      destination,
    };

    // 根据交通方式选择API
    switch (mode) {
      case 'walk':
        url = 'https://restapi.amap.com/v3/direction/walking';
        break;
      case 'subway':
      case 'bus':
      case 'transfer':
        url = 'https://restapi.amap.com/v3/direction/transit/integrated';
        params.city = query.city || '北京';
        break;
      case 'riding':
        url = 'https://restapi.amap.com/v4/direction/bicycling';
        break;
      case 'drive':
        url = 'https://restapi.amap.com/v3/direction/driving';
        break;
      default:
        url = 'https://restapi.amap.com/v3/direction/walking';
    }

    try {
      const response = await firstValueFrom(
        this.httpService.get(url, { params }),
      );

      if (response.data.status !== '1') {
        throw new Error(`Amap API error: ${response.data.info}`);
      }

      if (mode === 'subway' || mode === 'bus' || mode === 'transfer') {
        return this.parseTransitRoute(response.data, mode);
      }

      return this.parsePathRoute(response.data, mode);
    } catch (error) {
      // 如果高德API调用失败，返回估算数据
      return this.estimateRoute(fromLat, fromLng, toLat, toLng, mode);
    }
  }

  private parsePathRoute(data: any, mode: string) {
    const route = data.route;
    const path = route?.paths?.[0];

    if (!path) {
      throw new Error('Amap API returned empty path');
    }

    const steps = (path.steps || []).map((step: any) => ({
      instruction: step.instruction,
      distance: parseInt(step.distance || '0'),
      duration: parseInt(step.duration || '0'),
      transportType: this.mapModeToTransportType(mode),
      path: this.parsePolyline(step.polyline),
    }));

    return {
      success: true,
      data: {
        distance: parseInt(path.distance || '0'),
        duration: parseInt(path.duration || '0'),
        cost: path.taxi_cost ? parseFloat(path.taxi_cost) : 0,
        transportType: this.mapModeToTransportType(mode),
        transportName: this.mapModeToTransportName(mode),
        lineNames: [],
        path: {
          points: steps.flatMap((step: any) => step.path || []),
        },
        isEstimated: false,
        steps,
      },
    };
  }

  private parseTransitRoute(data: any, mode: string) {
    const transit = data.route?.transits?.[0];

    if (!transit) {
      throw new Error('Amap API returned empty transit route');
    }

    const steps: Array<{
      instruction: string;
      distance: number;
      duration: number;
      transportType?: string;
      lineName?: string;
      stations?: string[];
      path?: number[][];
    }> = [];
    const lineNames: string[] = [];

    for (const segment of transit.segments || []) {
      const walking = segment.walking;
      if (walking?.steps?.length) {
        const walkingPath = walking.steps.flatMap((item: any) => this.parsePolyline(item.polyline));
        steps.push({
          instruction: walking.steps.map((item: any) => item.instruction).join('；'),
          distance: parseInt(walking.distance || '0'),
          duration: parseInt(walking.duration || '0'),
          transportType: '步行',
          path: walkingPath,
        });
      }

      const bus = segment.bus;
      const buslines = bus?.buslines || [];

      for (const busline of buslines) {
        const lineName = busline.name || busline.name_cn || '';
        if (lineName) {
          lineNames.push(lineName);
        }

        const isSubwayLine =
          lineName.includes('地铁') ||
          lineName.includes('号线') ||
          lineName.toLowerCase().includes('subway');

        const stations: string[] = [];
        if (busline.departure_stop?.name) {
          stations.push(busline.departure_stop.name);
        }
        if (Array.isArray(busline.via_stops)) {
          stations.push(
            ...busline.via_stops
              .map((stop: any) => stop?.name)
              .filter((name: any) => typeof name === 'string' && name.length > 0),
          );
        }
        if (busline.arrival_stop?.name) {
          stations.push(busline.arrival_stop.name);
        }

        steps.push({
          instruction: isSubwayLine
            ? `乘坐${lineName}${busline.departure_stop?.name ? `，从${busline.departure_stop.name}上车` : ''}${busline.arrival_stop?.name ? `，到${busline.arrival_stop.name}下车` : ''}`
            : `乘坐${lineName}${busline.departure_stop?.name ? `，从${busline.departure_stop.name}上车` : ''}${busline.arrival_stop?.name ? `，到${busline.arrival_stop.name}下车` : ''}`,
          distance: parseInt(busline.distance || '0'),
          duration: parseInt(busline.duration || '0'),
          transportType: isSubwayLine ? '地铁' : '公交',
          lineName,
          stations: stations.length > 0 ? stations : undefined,
          path: this.parsePolyline(busline.polyline),
        });
      }

      const railway = segment.railway;
      if (railway && railway.name) {
        const lineName = railway.name;
        lineNames.push(lineName);
        const stations: string[] = [];
        if (railway.departure_stop?.name) {
          stations.push(railway.departure_stop.name);
        }
        if (Array.isArray(railway.via_stops)) {
          stations.push(
            ...railway.via_stops
              .map((stop: any) => stop?.name)
              .filter((name: any) => typeof name === 'string' && name.length > 0),
          );
        }
        if (railway.arrival_stop?.name) {
          stations.push(railway.arrival_stop.name);
        }
        steps.push({
          instruction: `乘坐${lineName}`,
          distance: parseInt(railway.distance || '0'),
          duration: parseInt(railway.time || '0') * 60,
          transportType: '地铁',
          lineName,
          stations: stations.length > 0 ? stations : undefined,
          path: [],
        });
      }
    }

    const normalizedLineNames = Array.from(new Set(lineNames.filter(Boolean)));
    const detailedTransportType = normalizedLineNames.some((name) => name.includes('地铁') || name.includes('号线'))
      ? '地铁'
      : mode === 'bus'
        ? '公交'
        : '公交';
    const transportName =
      normalizedLineNames.length > 0 ? normalizedLineNames.join(' → ') : this.mapModeToTransportName(mode);

    return {
      success: true,
      data: {
        distance: parseInt(transit.distance || '0'),
        duration: parseInt(transit.duration || '0'),
        cost: transit.cost ? parseFloat(transit.cost) : 0,
        transportType: detailedTransportType,
        transportName,
        lineNames: normalizedLineNames,
        path: {
          points: steps.flatMap((step) => step.path || []),
        },
        isEstimated: false,
        steps,
      },
    };
  }

  private estimateRoute(
    fromLat: number,
    fromLng: number,
    toLat: number,
    toLng: number,
    mode: string,
  ) {
    // 计算直线距离（米）
    const distance = this.calculateDistance(fromLat, fromLng, toLat, toLng);
    
    // 估算实际距离（直线距离的1.2-1.5倍）
    const actualDistance = Math.round(distance * 1.3);
    
    // 根据交通方式估算时间和费用
    let duration: number;
    let cost: number;
    
    switch (mode) {
      case 'walk':
        duration = Math.round(actualDistance / 1.2); // 步行速度约1.2m/s
        cost = 0;
        break;
      case 'riding':
        duration = Math.round(actualDistance / 4.5);
        cost = 0;
        break;
      case 'subway':
        duration = Math.round(actualDistance / 8) + 300; // 地铁速度约8m/s + 换乘时间
        cost = Math.min(2 + Math.floor(actualDistance / 10000) * 2, 10); // 2-10元
        break;
      case 'bus':
        duration = Math.round(actualDistance / 5) + 600; // 公交速度约5m/s + 等车时间
        cost = 2;
        break;
      case 'taxi':
        duration = Math.round(actualDistance / 8);
        cost = Math.max(14, Math.round(14 + (actualDistance - 3000) / 1000 * 2.3));
        break;
      case 'drive':
        duration = Math.round(actualDistance / 10);
        cost = 0;
        break;
      default:
        duration = Math.round(actualDistance / 5);
        cost = 0;
    }

    return {
      success: true,
      data: {
        distance: actualDistance,
        duration,
        cost,
        transportType: this.mapModeToTransportType(mode),
        transportName: this.mapModeToTransportName(mode),
        lineNames:
          mode === 'subway'
            ? ['地铁线路待确认']
            : mode === 'transfer'
              ? ['公交/地铁线路待确认']
              : mode === 'bus'
                ? ['公交线路待确认']
                : [],
        path: {
          points: [
            [fromLng, fromLat],
            [toLng, toLat],
          ],
        },
        isEstimated: true,
        steps: [
          {
            instruction: `从起点到终点，约${Math.round(actualDistance / 1000 * 10) / 10}公里`,
            distance: actualDistance,
            duration,
            transportType: this.mapModeToTransportType(mode),
            lineName:
              mode === 'subway'
                ? '地铁线路待确认'
                : mode === 'transfer'
                  ? '公交/地铁线路待确认'
                  : mode === 'bus'
                    ? '公交线路待确认'
                    : undefined,
            stations:
              mode === 'subway'
                ? ['起点站待确认', '终点站待确认']
                : mode === 'transfer' || mode === 'bus'
                  ? ['站点待确认']
                  : undefined,
            path: [
              [fromLng, fromLat],
              [toLng, toLat],
            ],
          },
        ],
      },
    };
  }

  private parsePolyline(polyline?: string): number[][] {
    if (!polyline) {
      return [];
    }

    return polyline
      .split(';')
      .map((point) => point.split(',').map((value) => Number(value)))
      .filter((point) => point.length === 2 && point.every((value) => !Number.isNaN(value)));
  }

  private mapModeToTransportType(mode: string) {
    switch (mode) {
      case 'walk':
        return '步行';
      case 'riding':
        return '骑行';
      case 'subway':
        return '地铁';
      case 'bus':
      case 'transfer':
        return '公交';
      case 'taxi':
        return '出租车';
      case 'drive':
        return '自驾';
      default:
        return '步行';
    }
  }

  private mapModeToTransportName(mode: string) {
    switch (mode) {
      case 'walk':
        return '步行前往';
      case 'riding':
        return '骑行前往';
      case 'subway':
        return '地铁出行';
      case 'bus':
      case 'transfer':
        return '公交出行';
      case 'taxi':
        return '打车前往';
      case 'drive':
        return '驾车前往';
      default:
        return '步行前往';
    }
  }

  private calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371000; // 地球半径（米）
    const radLat1 = (lat1 * Math.PI) / 180;
    const radLat2 = (lat2 * Math.PI) / 180;
    const deltaLat = ((lat2 - lat1) * Math.PI) / 180;
    const deltaLng = ((lng2 - lng1) * Math.PI) / 180;

    const a =
      Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
      Math.cos(radLat1) *
        Math.cos(radLat2) *
        Math.sin(deltaLng / 2) *
        Math.sin(deltaLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return Math.round(R * c);
  }
}
