import { Test, TestingModule } from '@nestjs/testing';
import { AiCoreController } from './ai-core.controller';

describe('AiCoreController', () => {
  let controller: AiCoreController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiCoreController],
    }).compile();

    controller = module.get<AiCoreController>(AiCoreController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
