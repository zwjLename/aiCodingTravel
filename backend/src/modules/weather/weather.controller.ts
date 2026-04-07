import { Controller, Get, Post, Param, Query, UseGuards, Body } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { WeatherService } from './weather.service';

@ApiTags('天气')
@Controller('weather')
export class WeatherController {
  constructor(private readonly weatherService: WeatherService) {}

  @Get(':cityCode/:date')
  @ApiOperation({ summary: '获取指定日期天气' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getWeather(
    @Param('cityCode') cityCode: string,
    @Param('date') date: string,
  ) {
    return this.weatherService.getWeather(cityCode, date);
  }

  @Get('trip/:tripId')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取行程期间完整天气预报' })
  async getTripWeather(@Param('tripId') tripId: string) {
    return this.weatherService.getTripWeatherForecast(tripId);
  }

  @Post('sync')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '手动触发天气同步' })
  async syncWeather(@Body('cityCode') cityCode?: string) {
    return this.weatherService.triggerWeatherSync(cityCode);
  }

  @Get('cache/stats')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取天气缓存统计' })
  async getCacheStats() {
    return this.weatherService.getCacheStats();
  }
}
