import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { CalendarService } from './calendar.service.js';
import { CalendarController } from './calendar.controller.js';
@Module({
  imports: [AuthModule],
  providers: [CalendarService],
  controllers: [CalendarController],
  exports: [CalendarService],
})
export class CalendarModule {}
