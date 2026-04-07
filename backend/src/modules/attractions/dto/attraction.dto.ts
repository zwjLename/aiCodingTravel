import { IsString, IsOptional, IsNumber, IsArray } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SearchAttractionsDto {
  @ApiProperty({ description: '搜索关键词', required: false })
  @IsOptional()
  @IsString()
  keyword?: string;

  @ApiProperty({ description: '限定城市', required: false })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiProperty({ description: '景点类型', required: false })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiProperty({ description: '页码', required: false, default: 1 })
  @IsOptional()
  @IsNumber()
  page?: number;

  @ApiProperty({ description: '每页数量', required: false, default: 20 })
  @IsOptional()
  @IsNumber()
  limit?: number;
}

export class AttractionDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  name: string;

  @ApiProperty({ required: false })
  nameEn?: string;

  @ApiProperty({ required: false })
  description?: string;

  @ApiProperty()
  city: string;

  @ApiProperty({ required: false })
  district?: string;

  @ApiProperty({ required: false })
  address?: string;

  @ApiProperty()
  longitude: number;

  @ApiProperty()
  latitude: number;

  @ApiProperty({ required: false })
  category?: string;

  @ApiProperty({ type: [String], required: false })
  tags?: string[];

  @ApiProperty({ type: [String], required: false })
  images?: string[];

  @ApiProperty({ required: false })
  openTime?: string;

  @ApiProperty({ required: false })
  ticketPrice?: number;

  @ApiProperty({ required: false })
  duration?: number;

  @ApiProperty()
  rating: number;

  @ApiProperty()
  reviewCount: number;
}
