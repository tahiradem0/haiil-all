import { Module } from '@nestjs/common';
import { AffiliatesController, AdminAffiliatesController } from './affiliates.controller';
import { AffiliatesService } from './affiliates.service';
import { PrismaService } from '../../prisma.service';
import { AffiliateEventsListener } from './events/affiliate-events.listener';

@Module({
  controllers: [AffiliatesController, AdminAffiliatesController],
  providers: [AffiliatesService, PrismaService, AffiliateEventsListener],
  exports: [AffiliatesService]
})
export class AffiliatesModule {}
