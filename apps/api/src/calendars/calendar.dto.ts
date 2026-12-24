import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { CalendarRole } from '../generated/prisma/enums.js';

export class CalendarDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name!: string;
  @IsOptional() @Matches(/^#[0-9a-f]{6}$/i) color?: string;
}
export class InviteDto {
  @IsEmail() @MaxLength(254) email!: string;
  @IsEnum(CalendarRole) role!: CalendarRole;
}
export class RoleDto {
  @IsEnum(CalendarRole) role!: CalendarRole;
}
export class EventDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(150)
  title!: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @IsISO8601({ strict: true }) startsAt!: string;
  @IsISO8601({ strict: true }) endsAt!: string;
  @IsOptional() @IsBoolean() allDay?: boolean;
}
export class EventRangeDto {
  @IsISO8601({ strict: true }) start!: string;
  @IsISO8601({ strict: true }) end!: string;
}
