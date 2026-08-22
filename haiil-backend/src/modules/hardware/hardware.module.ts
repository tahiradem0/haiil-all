import { Module } from '@nestjs/common';
import { HardwareController } from './hardware.controller';
import { HardwareService } from './hardware.service';
import { PrismaService } from '../../prisma.service';

@Module({
  controllers: [HardwareController],
  providers: [HardwareService, PrismaService],
})
export class HardwareModule {}
