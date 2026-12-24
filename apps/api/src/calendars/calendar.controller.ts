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
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../users/types/authenticated-user.type.js';
import { CalendarService } from './calendar.service.js';
import {
  CalendarDto,
  EventDto,
  EventRangeDto,
  InviteDto,
  RoleDto,
} from './calendar.dto.js';

@ApiTags('Calendars')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller()
export class CalendarController {
  constructor(private readonly service: CalendarService) {}
  @Get('calendars') list(@CurrentUser() u: AuthenticatedUser) {
    return this.service.list(u.id);
  }
  @Post('calendars') create(
    @CurrentUser() u: AuthenticatedUser,
    @Body() dto: CalendarDto,
  ) {
    return this.service.create(u.id, dto);
  }
  @Put('calendars/:id') @HttpCode(204) update(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: CalendarDto,
  ) {
    return this.service.update(u.id, id, dto);
  }
  @Delete('calendars/:id') @HttpCode(204) remove(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.remove(u.id, id);
  }
  @Get('calendars/invitations') invitations(
    @CurrentUser() u: AuthenticatedUser,
  ) {
    return this.service.invitations(u.id);
  }
  @Post('calendars/:id/accept') @HttpCode(204) accept(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.accept(u.id, id);
  }
  @Get('calendars/:id/members') members(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.members(u.id, id);
  }
  @Post('calendars/:id/members') @HttpCode(204) invite(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: InviteDto,
  ) {
    return this.service.invite(u.id, id, dto);
  }
  @Patch('calendars/:id/members/:memberId') @HttpCode(204) role(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Param('memberId') memberId: string,
    @Body() dto: RoleDto,
  ) {
    return this.service.changeRole(u.id, id, memberId, dto);
  }
  @Delete('calendars/:id/members/:memberId') @HttpCode(204) member(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Param('memberId') memberId: string,
  ) {
    return this.service.removeMember(u.id, id, memberId);
  }
  @Get('events') events(
    @CurrentUser() u: AuthenticatedUser,
    @Query() dto: EventRangeDto,
  ) {
    return this.service.listEvents(u.id, dto);
  }
  @Post('calendars/:id/events') createEvent(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: EventDto,
  ) {
    return this.service.createEvent(u.id, id, dto);
  }
  @Put('events/:id') @HttpCode(204) updateEvent(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: EventDto,
  ) {
    return this.service.updateEvent(u.id, id, dto);
  }
  @Delete('events/:id') @HttpCode(204) removeEvent(
    @CurrentUser() u: AuthenticatedUser,
    @Param('id') id: string,
  ) {
    return this.service.removeEvent(u.id, id);
  }
}
