import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AffiliatesController } from './affiliates.controller';
import { AffiliatesService } from './affiliates.service';

describe('AffiliatesController', () => {
  let controller: AffiliatesController;
  const mockService = {
    getCommissionRules: jest.fn(),
    getAllMaterials: jest.fn(),
    registerAffiliate: jest.fn(),
    getAffiliateDetails: jest.fn(),
    requestWithdrawal: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AffiliatesController],
      providers: [{ provide: AffiliatesService, useValue: mockService }],
    }).compile();

    controller = module.get<AffiliatesController>(AffiliatesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('prevents an affiliate from viewing another affiliate account', async () => {
    await expect(
      controller.getMyDetails('other-user', { user: { id: 'self-user', role: 'affiliate' } }),
    ).rejects.toThrow(ForbiddenException);
  });
});
