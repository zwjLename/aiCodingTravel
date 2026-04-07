import { IsNumber, IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class PlanRouteDto {
  @ApiProperty({ description: '起点纬度' })
  @IsNumber()
  fromLat: number;

  @ApiProperty({ description: '起点经度' })
  @IsNumber()
  fromLng: number;

  @ApiProperty({ description: '终点纬度' })
  @IsNumber()
  toLat: number;

  @ApiProperty({ description: '终点经度' })
  @IsNumber()
  toLng: number;

  @ApiProperty({ description: '交通方式', enum: ['walk', 'subway', 'bus', 'taxi', 'drive'] })
  @IsString()
  mode: 'walk' | 'subway' | 'bus' | 'taxi' | 'drive';

  @ApiProperty({ description: '城市（公交/地铁需要）', required: false })
  @IsOptional()
  @IsString()
  city?: string;
}

export class RouteResponseDto {
  @ApiProperty()
  distance: number;

  @ApiProperty()
  duration: number;

  @ApiProperty()
  cost: number;

  @ApiProperty()
  transportType: string;

  @ApiProperty()
  isEstimated: boolean;

  @ApiProperty({ type: [Object] })
  steps: Array<{
    instruction: string;
    distance: number;
    duration: number;
    path?: string;
  }>;
}
