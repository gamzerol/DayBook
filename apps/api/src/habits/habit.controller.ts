import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../users/types/authenticated-user.type.js';
import { HabitService } from './habit.service.js';
import {
  HabitDto,
  HabitDetailsDto,
  HabitLogDto,
  HabitRangeDto,
} from './habit.dto.js';
@ApiTags('Habits')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('habits')
export class HabitController {
  constructor(private readonly service: HabitService) {}
  @Get() list(
    @CurrentUser() u: AuthenticatedUser,
    @Query() dto: HabitRangeDto,
  ) {
    return this.service.list(u.id, u.timezone, dto);
  }
  @Post() create(@CurrentUser() u: AuthenticatedUser, @Body() dto: HabitDto) {
    return this.service.create(u.id, u.timezone, dto);
  }
  @Put(':id') @HttpCode(204) update(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: HabitDetailsDto,
  ) {
    return this.service.update(u.id, id, dto);
  }
  @Delete(':id') @HttpCode(204) archive(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.archive(u.id, id);
  }
  @Put(':id/logs') @HttpCode(204) log(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: HabitLogDto,
  ) {
    return this.service.log(u.id, u.timezone, id, dto);
  }
}
