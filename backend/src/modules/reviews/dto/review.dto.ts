import { IsString, IsNumber, IsOptional, IsArray, IsBoolean, Min, Max, IsDateString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateReviewDto {
  @ApiProperty({ description: '景点ID' })
  @IsString()
  attractionId: string;

  @ApiProperty({ description: '关联行程ID', required: false })
  @IsOptional()
  @IsString()
  tripId?: string;

  @ApiProperty({ description: '评分', minimum: 1, maximum: 5 })
  @IsNumber()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiProperty({ description: '评论内容' })
  @IsString()
  content: string;

  @ApiProperty({ description: '评论图片', required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @ApiProperty({ description: '游览日期', required: false })
  @IsOptional()
  @IsDateString()
  visitDate?: string;

  @ApiProperty({ description: '游览时长（分钟）', required: false })
  @IsOptional()
  @IsNumber()
  visitDuration?: number;

  @ApiProperty({ description: '同行人', required: false, enum: ['solo', 'couple', 'family', 'friends'] })
  @IsOptional()
  @IsString()
  travelCompanion?: 'solo' | 'couple' | 'family' | 'friends';

  @ApiProperty({ description: '是否为攻略', required: false, default: false })
  @IsOptional()
  @IsBoolean()
  isGuide?: boolean;
}

export class UpdateReviewDto {
  @ApiProperty({ description: '评分', required: false, minimum: 1, maximum: 5 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  rating?: number;

  @ApiProperty({ description: '评论内容', required: false })
  @IsOptional()
  @IsString()
  content?: string;

  @ApiProperty({ description: '评论图片', required: false, type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[];

  @ApiProperty({ description: '是否为攻略', required: false })
  @IsOptional()
  @IsBoolean()
  isGuide?: boolean;
}

export class ReviewResponseDto {
  @ApiProperty()
  id: string;

  @ApiProperty()
  userId: string;

  @ApiProperty()
  attractionId: string;

  @ApiProperty()
  rating: number;

  @ApiProperty()
  content: string;

  @ApiProperty({ type: [String] })
  images: string[];

  @ApiProperty()
  helpfulCount: number;

  @ApiProperty()
  isGuide: boolean;

  @ApiProperty()
  createdAt: string;

  @ApiProperty()
  user: {
    username: string;
    avatarUrl: string;
  };
}
