import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { UsersModule } from './modules/users/users.module';
import { GymsModule } from './modules/gyms/gyms.module';
import { WorkoutsModule } from './modules/workouts/workouts.module';
import { NutritionModule } from './modules/nutrition/nutrition.module';
import { AuthModule } from './modules/auth/auth.module';
import { AdminModule } from './modules/admin/admin.module';
import { ScheduleModule } from '@nestjs/schedule';
import { MembersModule } from './modules/members/members.module';
import { MarketplaceModule } from './modules/marketplace/marketplace.module';
import { AiCoreModule } from './modules/ai-core/ai-core.module';

@Module({
  imports: [UsersModule, GymsModule, WorkoutsModule, NutritionModule, AuthModule, AdminModule, MembersModule, ScheduleModule.forRoot(), MarketplaceModule, AiCoreModule],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
