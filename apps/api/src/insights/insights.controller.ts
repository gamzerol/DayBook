import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../users/types/authenticated-user.type.js';
import { InsightsService } from './insights.service.js';
import { InsightQueryDto } from './insights.dto.js';
@ApiTags('Insights')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class InsightsController {
  constructor(private readonly service: InsightsService) {}
  @Get('insights') report(
    @CurrentUser() u: AuthenticatedUser,
    @Query() dto: InsightQueryDto,
  ) {
    return this.service.report(u.id, u.timezone, dto.days);
  }
  @Get('overview') overview(@CurrentUser() u: AuthenticatedUser) {
    return this.service.overview(u.id, u.timezone);
  }
}
