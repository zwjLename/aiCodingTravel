import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { RoutesService } from './routes.service';
import { PlanRouteDto } from './dto/route.dto';

@ApiTags('路线')
@Controller('routes')
export class RoutesController {
  constructor(private readonly routesService: RoutesService) {}

  @Get('plan')
  @ApiOperation({ summary: '规划两点间路线' })
  @ApiResponse({ status: 200, description: '路线规划成功' })
  async planRoute(@Query() query: PlanRouteDto) {
    return this.routesService.planRoute(query);
  }
}
