import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { HabitService } from './habit.service.js';
import { HabitController } from './habit.controller.js';
@Module({
  imports: [AuthModule],
  providers: [HabitService],
  controllers: [HabitController],
})
export class HabitModule {}
