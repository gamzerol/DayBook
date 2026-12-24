import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CalendarModule } from '../calendars/calendar.module.js';
import { PlannerController } from './planner.controller.js';
import { PlannerService } from './planner.service.js';
@Module({
  imports: [AuthModule, CalendarModule],
  providers: [PlannerService],
  controllers: [PlannerController],
})
export class PlannerModule {}
