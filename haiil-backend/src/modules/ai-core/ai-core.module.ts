import { Module } from '@nestjs/common';
import { AiCoreService } from './ai-core.service';
import { AiCoreController } from './ai-core.controller';
import { PrismaService } from '../../prisma.service';

@Module({
  providers: [AiCoreService, PrismaService],
  controllers: [AiCoreController]
})
export class AiCoreModule {}
