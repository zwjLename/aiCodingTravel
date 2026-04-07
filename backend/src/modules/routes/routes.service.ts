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
        url = 'https://restapi.amap.com/v3/direction/transit/integrated';
        params.city = query.city || '北京';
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

      const route = response.data.route;
      const path = route.paths[0];

      return {
        success: true,
        data: {
          distance: parseInt(path.distance),
          duration: parseInt(path.duration),
          cost: path.taxi_cost ? parseFloat(path.taxi_cost) : 0,
          transportType: mode,
          steps: path.steps.map((step: any) => ({
            instruction: step.instruction,
            distance: parseInt(step.distance),
            duration: parseInt(step.duration),
            path: step.polyline,
          })),
        },
      };
    } catch (error) {
      // 如果高德API调用失败，返回估算数据
      return this.estimateRoute(fromLat, fromLng, toLat, toLng, mode);
    }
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
        transportType: mode,
        isEstimated: true,
        steps: [
          {
            instruction: `从起点到终点，约${Math.round(actualDistance / 1000 * 10) / 10}公里`,
            distance: actualDistance,
            duration,
          },
        ],
      },
    };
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
