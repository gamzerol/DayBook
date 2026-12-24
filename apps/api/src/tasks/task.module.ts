import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { TaskController } from './task.controller.js';
import { TaskService } from './task.service.js';
@Module({
  imports: [AuthModule],
  providers: [TaskService],
  controllers: [TaskController],
})
export class TaskModule {}
