import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import type { AuthenticatedUser } from '../users/types/authenticated-user.type.js';
import { TaskService } from './task.service.js';
import { TaskDto, TaskQueryDto, TaskStatusDto } from './task.dto.js';
@ApiTags('Tasks')
@ApiBearerAuth()
@Controller('tasks')
@UseGuards(JwtAuthGuard)
export class TaskController {
  constructor(private readonly service: TaskService) {}
  @Get() list(
    @CurrentUser() u: AuthenticatedUser,
    @Query() query: TaskQueryDto,
  ) {
    return this.service.list(u.id, query);
  }
  @Post() create(@CurrentUser() u: AuthenticatedUser, @Body() dto: TaskDto) {
    return this.service.create(u.id, dto);
  }
  @Put(':id') update(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: TaskDto,
  ) {
    return this.service.update(u.id, id, dto);
  }
  @Patch(':id/status') status(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: TaskStatusDto,
  ) {
    return this.service.setStatus(u.id, id, dto.status);
  }
  @Delete(':id') @HttpCode(204) remove(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.remove(u.id, id);
  }
}
