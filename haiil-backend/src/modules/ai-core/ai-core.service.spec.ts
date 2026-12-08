import { Test, TestingModule } from '@nestjs/testing';
import { AiCoreService } from './ai-core.service';
import { PrismaService } from '../../prisma.service';

describe('AiCoreService', () => {
  let service: AiCoreService;
  const mockPrisma = {};

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiCoreService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AiCoreService>(AiCoreService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
