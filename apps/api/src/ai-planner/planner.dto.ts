import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsISO8601,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
export class PlanWindowDto {
  @IsISO8601({ strict: true }) start!: string;
  @IsISO8601({ strict: true }) end!: string;
}
export class DraftDto extends PlanWindowDto {
  @IsString() @MinLength(1) @MaxLength(1000) prompt!: string;
}
export class PlanBlockDto {
  @IsString() @MinLength(1) @MaxLength(100) taskId!: string;
  @IsISO8601({ strict: true }) startsAt!: string;
  @IsISO8601({ strict: true }) endsAt!: string;
}
export class ApplyPlanDto extends PlanWindowDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => PlanBlockDto)
  blocks!: PlanBlockDto[];
}
