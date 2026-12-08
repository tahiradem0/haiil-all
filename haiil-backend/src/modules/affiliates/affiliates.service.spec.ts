import { Test, TestingModule } from '@nestjs/testing';
import { AffiliatesService } from './affiliates.service';
import { PrismaService } from '../../prisma.service';

describe('AffiliatesService', () => {
  let service: AffiliatesService;
  const mockPrisma = {
    affiliate: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AffiliatesService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AffiliatesService>(AffiliatesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
