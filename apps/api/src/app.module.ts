import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { CalendarModule } from './calendars/calendar.module.js';
import { TaskModule } from './tasks/task.module.js';
import { HabitModule } from './habits/habit.module.js';
import { ProfileModule } from './profile/profile.module.js';
import { InsightsModule } from './insights/insights.module.js';
import { PlannerModule } from './ai-planner/planner.module.js';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { PrismaModule } from './prisma/prisma.module.js';
import { UsersModule } from './users/users.module.js';
import { AuthModule } from './auth/auth.module.js';
import { SessionsModule } from './sessions/sessions.module.js';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
    }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60000, limit: 300 }] }),
    PrismaModule,
    UsersModule,
    AuthModule,
    SessionsModule,
    CalendarModule,
    TaskModule,
    HabitModule,
    ProfileModule,
    InsightsModule,
    PlannerModule,
  ],
  controllers: [AppController],
  providers: [AppService, { provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
