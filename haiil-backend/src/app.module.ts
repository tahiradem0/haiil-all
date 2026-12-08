import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaService } from './prisma.service';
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
import { ThrottlerModule } from '@nestjs/throttler';
import { NutritionAIModule } from './modules/nutrition-ai/nutrition-ai.module';
import { WorkoutAiModule } from './modules/workout-ai/workout-ai.module';
import { AffiliatesModule } from './modules/affiliates/affiliates.module';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { SurveyModule } from './modules/survey/survey.module';
import { SeoModule } from './modules/seo/seo.module';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'path';

import { HardwareModule } from './modules/hardware/hardware.module';
import { FinanceModule } from './modules/finance/finance.module';
import { GroupProgramsModule } from './modules/group-programs/group-programs.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { ScopeGuard } from './common/guards/scope.guard';

@Module({
  imports: [
    ThrottlerModule.forRoot([{
      ttl: 60000,
      limit: 100, // 100 requests per minute
    }]),
    ServeStaticModule.forRoot(
      {
        rootPath: join(process.cwd(), 'public'),
        serveRoot: '/survey-app',
      },
      {
        rootPath: join(process.cwd(), 'public/pitch'),
        serveRoot: '/pitch',
      }
    ),
    EventEmitterModule.forRoot(),
    UsersModule, GymsModule, WorkoutsModule, NutritionModule, AuthModule, AdminModule, MembersModule, ScheduleModule.forRoot(), MarketplaceModule, AiCoreModule, NutritionAIModule, WorkoutAiModule, AffiliatesModule, SurveyModule, SeoModule, HardwareModule, FinanceModule, GroupProgramsModule
  ],
  controllers: [AppController],
  providers: [
    AppService,
    PrismaService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ScopeGuard,
    },
  ],
})
export class AppModule {}
