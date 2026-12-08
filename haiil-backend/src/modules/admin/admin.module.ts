import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { PrismaService } from '../../prisma.service';
import { GamificationController } from './gamification.controller';
import { GamificationService } from './gamification.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule],
  controllers: [AdminController, GamificationController],
  providers: [AdminService, GamificationService, PrismaService],
})
export class AdminModule {}
