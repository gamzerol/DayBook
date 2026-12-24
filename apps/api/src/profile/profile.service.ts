import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { safeUserSelect } from '../users/constants/user-select.constant.js';
import type { ProfileDto } from './profile.dto.js';
@Injectable()
export class ProfileService {
  constructor(private readonly db: PrismaService) {}
  update(userId: string, dto: ProfileDto) {
    // Intl and PostgreSQL must both recognize the named time zone. Reject offset-only zones.
    if (!/^(UTC|[A-Za-z_]+\/[A-Za-z0-9_+\-/]+)$/.test(dto.timezone))
      throw new BadRequestException('Choose an IANA time zone.');
    try {
      new Intl.DateTimeFormat('en', { timeZone: dto.timezone }).format();
    } catch {
      throw new BadRequestException('Invalid time zone.');
    }
    return this.db.user.update({
      where: { id: userId },
      data: {
        firstName: dto.firstName,
        lastName: dto.lastName,
        timezone: dto.timezone,
      },
      select: safeUserSelect,
    });
  }
}
