import { BadRequestException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { MarketplaceService } from './marketplace.service';
import { PrismaService } from '../../prisma.service';

describe('MarketplaceService', () => {
  let service: MarketplaceService;
  const mockPrisma = {
    marketProduct: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    systemSetting: {
      findUnique: jest.fn(),
    },
  };
  const mockEmitter = { emit: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MarketplaceService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: EventEmitter2, useValue: mockEmitter },
      ],
    }).compile();

    service = module.get<MarketplaceService>(MarketplaceService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rejects orders missing buyerId or items with BadRequestException', async () => {
    await expect(
      service.createOrder({ buyerType: 'User', buyerId: '', items: [{ productId: 'p1', quantity: 1 }] }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createOrder({ buyerType: 'User', buyerId: 'buyer-1', items: [] }),
    ).rejects.toThrow(BadRequestException);
  });

  it('blocks unknown public settings', async () => {
    await expect(service.getPublicSetting('CHAPA_MODE')).rejects.toThrow(BadRequestException);
  });
});
