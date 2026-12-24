import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../users/types/authenticated-user.type.js';
import { PlannerService } from './planner.service.js';
import { DraftDto, ApplyPlanDto } from './planner.dto.js';
@ApiTags('AI Planner')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai-planner')
export class PlannerController {
  constructor(private readonly service: PlannerService) {}
  @Post('draft')
  @HttpCode(200)
  @Throttle({ default: { limit: 5, ttl: 60000 } })
  draft(@CurrentUser() u: AuthenticatedUser, @Body() dto: DraftDto) {
    return this.service.draft(u.id, u.timezone, dto);
  }
  @Post('apply') apply(
    @CurrentUser() u: AuthenticatedUser,
    @Body() dto: ApplyPlanDto,
  ) {
    return this.service.apply(u.id, u.timezone, dto);
  }
}
