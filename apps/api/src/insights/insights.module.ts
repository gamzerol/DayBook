import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { InsightsService } from './insights.service.js';
import { InsightsController } from './insights.controller.js';
@Module({
  imports: [AuthModule],
  providers: [InsightsService],
  controllers: [InsightsController],
})
export class InsightsModule {}
