import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { TripsService } from './trips.service';
import { TripGenerationService } from './trip-generation.service';
import { GenerateTripDto, UpdateTripDto, TripListQueryDto, RegenerateDayDto } from './dto/trip.dto';

@ApiTags('行程')
@Controller('trips')
export class TripsController {
  constructor(
    private readonly tripsService: TripsService,
    private readonly tripGenerationService: TripGenerationService,
  ) {}

  @Post('generate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: '生成行程' })
  @ApiResponse({ status: 201, description: '行程生成成功' })
  async generateTrip(
    @Body() generateTripDto: GenerateTripDto,
    @Request() req,
  ) {
    return this.tripGenerationService.generateTrip(generateTripDto, req.user.userId);
  }

  @Post(':id/generate')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '根据已有行程生成详细规划' })
  async generateTripById(@Param('id') id: string, @Request() req) {
    return this.tripGenerationService.generateExistingTrip(id, req.user.userId);
  }

  @Post(':id/regenerate-day')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: '重新生成某一天行程' })
  async regenerateTripDay(
    @Param('id') id: string,
    @Body() regenerateDayDto: RegenerateDayDto,
    @Request() req,
  ) {
    return this.tripGenerationService.regenerateDay(id, req.user.userId, regenerateDayDto.dayNumber);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取用户行程列表' })
  async getTrips(@Query() query: TripListQueryDto, @Request() req) {
    return this.tripsService.findAll(req.user.userId, query);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '获取行程详情' })
  async getTrip(@Param('id') id: string, @Request() req) {
    return this.tripsService.findOne(id, req.user.userId);
  }

  @Put(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: '更新行程' })
  async updateTrip(
    @Param('id') id: string,
    @Body() updateTripDto: UpdateTripDto,
    @Request() req,
  ) {
    return this.tripsService.update(id, req.user.userId, updateTripDto);
  }

  @Delete(':id')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: '删除行程' })
  async deleteTrip(@Param('id') id: string, @Request() req) {
    return this.tripsService.remove(id, req.user.userId);
  }
}
