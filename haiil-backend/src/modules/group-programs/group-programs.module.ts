import { Module } from '@nestjs/common';
import { GroupProgramsService } from './group-programs.service';
import { GroupProgramsController } from './group-programs.controller';
import { PrismaService } from '../../prisma.service';

@Module({
  providers: [GroupProgramsService, PrismaService],
  controllers: [GroupProgramsController]
})
export class GroupProgramsModule {}
