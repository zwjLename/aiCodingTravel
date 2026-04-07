import { IsString, IsDateString, IsArray, IsOptional, IsNumber, Min, Max } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class GenerateTripDto {
  @ApiProperty({ description: '目的地名称' })
  @IsString()
  destination: string;

  @ApiProperty({ description: '城市编码（用于天气查询）' })
  @IsString()
  destinationCode: string;

  @ApiProperty({ description: '开始日期', format: 'date' })
  @IsDateString()
  startDate: string;

  @ApiProperty({ description: '结束日期', format: 'date' })
  @IsDateString()
  endDate: string;

  @ApiProperty({ description: '旅行风格标签数组', example: ['citywalk', '美食探索'] })
  @IsArray()
  @IsString({ each: true })
  travelStyles: string[];

  @ApiProperty({ description: '出行人数', required: false, default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(20)
  travelerCount?: number;

  @ApiProperty({ description: '预算范围', required: false })
  @IsOptional()
  @IsNumber()
  budget?: number;
}

export class UpdateTripDto {
  @ApiProperty({ description: '行程标题', required: false })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiProperty({ description: '行程状态', required: false, enum: ['planning', 'ongoing', 'completed', 'cancelled'] })
  @IsOptional()
  @IsString()
  status?: 'planning' | 'ongoing' | 'completed' | 'cancelled';

  @ApiProperty({ description: '是否公开', required: false })
  @IsOptional()
  isPublic?: boolean;

  @ApiProperty({ description: '封面图片', required: false })
  @IsOptional()
  @IsString()
  coverImage?: string;
}

export class CreateTripDto {
  @ApiProperty({ description: '目的地名称' })
  @IsString()
  destination: string;

  @ApiProperty({ description: '开始日期', format: 'date' })
  @IsDateString()
  start_date: string;

  @ApiProperty({ description: '结束日期', format: 'date' })
  @IsDateString()
  end_date: string;

  @ApiProperty({ description: '旅行风格标签数组', example: ['citywalk', '美食探索'] })
  @IsArray()
  @IsString({ each: true })
  travel_styles: string[];

  @ApiProperty({ description: '预算等级', required: false, enum: ['经济', '舒适', '豪华'] })
  @IsOptional()
  @IsString()
  budget_level?: '经济' | '舒适' | '豪华';

  @ApiProperty({ description: '备注需求', required: false })
  @IsOptional()
  @IsString()
  notes?: string;
}

export class RegenerateDayDto {
  @ApiProperty({ description: '需要重新生成的天数' })
  @IsNumber()
  @Min(1)
  dayNumber: number;
}

export class TripListQueryDto {
  @ApiProperty({ description: '页码', required: false, default: 1 })
  @IsOptional()
  @IsNumber()
  page?: number;

  @ApiProperty({ description: '每页数量', required: false, default: 10 })
  @IsOptional()
  @IsNumber()
  limit?: number;

  @ApiProperty({ description: '行程状态过滤', required: false })
  @IsOptional()
  @IsString()
  status?: string;
}

export class TripResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  title: string;

  @ApiProperty()
  destination: string;

  @ApiProperty()
  startDate: string;

  @ApiProperty()
  endDate: string;

  @ApiProperty()
  travelStyles: string[];

  @ApiProperty()
  status: string;

  @ApiProperty()
  isPublic: boolean;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  days: TripDayDto[];
}

export class TripDayDto {
  @ApiProperty()
  dayNumber: number;

  @ApiProperty()
  date: string;

  @ApiProperty()
  attractions: TripAttractionDto[];

  @ApiProperty({ required: false })
  transports?: TransportDto[];
}

export class TripAttractionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty()
  startTime: string;

  @ApiProperty()
  endTime: string;

  @ApiProperty()
  duration: number;

  @ApiProperty()
  recommendationReason: string;

  @ApiProperty({ required: false })
  userNotes?: string;

  @ApiProperty()
  status: string;
}

export class TransportDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  transportType: string;

  @ApiProperty()
  duration: number;

  @ApiProperty()
  distance: number;

  @ApiProperty()
  cost: number;
}
