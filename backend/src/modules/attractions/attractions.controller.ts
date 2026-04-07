import { Controller, Get, Post, Param, Query, UseGuards, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AttractionsService } from './attractions.service';
import { SearchAttractionsDto } from './dto/attraction.dto';

@ApiTags('景点')
@Controller('attractions')
export class AttractionsController {
  constructor(private readonly attractionsService: AttractionsService) {}

  @Get('search')
  @ApiOperation({ summary: '搜索景点' })
  async searchAttractions(@Query() query: SearchAttractionsDto) {
    return this.attractionsService.search(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '获取景点详情' })
  async getAttraction(@Param('id') id: string) {
    return this.attractionsService.findOne(id);
  }

  @Get(':id/reviews')
  @ApiOperation({ summary: '获取景点评价' })
  async getAttractionReviews(
    @Param('id') id: string,
    @Query('page') page: number = 1,
    @Query('limit') limit: number = 10,
    @Query('sort') sort: string = 'newest',
  ) {
    return this.attractionsService.getReviews(id, { page, limit, sort });
  }

  @Post(':id/favorite')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '收藏景点' })
  async favoriteAttraction(@Param('id') id: string, @Body('userId') userId: string) {
    return this.attractionsService.addFavorite(id, userId);
  }
}
