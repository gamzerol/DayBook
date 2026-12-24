import { Body, Controller, Put, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../users/types/authenticated-user.type.js';
import { ProfileService } from './profile.service.js';
import { ProfileDto } from './profile.dto.js';
@ApiTags('Profile')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('profile')
export class ProfileController {
  constructor(private readonly service: ProfileService) {}
  @Put() update(@CurrentUser() u: AuthenticatedUser, @Body() dto: ProfileDto) {
    return this.service.update(u.id, dto);
  }
}
