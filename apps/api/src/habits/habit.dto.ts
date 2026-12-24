import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
export class HabitDetailsDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name!: string;
  @IsOptional() @Matches(/^#[0-9a-f]{6}$/i) color?: string;
}
export class HabitDto extends HabitDetailsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(7)
  @ArrayUnique()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  weekdays!: number[];
}
export class HabitLogDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) date!: string;
  @IsBoolean() completed!: boolean;
}
export class HabitRangeDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) start!: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) end!: string;
}
