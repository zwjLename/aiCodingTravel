import { IsNumber, IsString, IsOptional } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';

export class PlanRouteDto {
  @ApiProperty({ description: '起点纬度' })
  @Type(() => Number)
  @IsNumber()
  fromLat: number;

  @ApiProperty({ description: '起点经度' })
  @Type(() => Number)
  @IsNumber()
  fromLng: number;

  @ApiProperty({ description: '终点纬度' })
  @Type(() => Number)
  @IsNumber()
  toLat: number;

  @ApiProperty({ description: '终点经度' })
  @Type(() => Number)
  @IsNumber()
  toLng: number;

  @ApiProperty({ description: '交通方式', enum: ['walk', 'riding', 'transfer', 'subway', 'bus', 'taxi', 'drive'] })
  @IsString()
  mode: 'walk' | 'riding' | 'transfer' | 'subway' | 'bus' | 'taxi' | 'drive';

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

  @ApiProperty({ required: false })
  transportName?: string;

  @ApiProperty({ type: [String], required: false })
  lineNames?: string[];

  @ApiProperty({ type: Object, required: false })
  path?: {
    points?: number[][];
  };

  @ApiProperty()
  isEstimated: boolean;

  @ApiProperty({ type: [Object] })
  steps: Array<{
    instruction: string;
    distance: number;
    duration: number;
    transportType?: string;
    lineName?: string;
    stations?: string[];
    path?: number[][];
  }>;
}
