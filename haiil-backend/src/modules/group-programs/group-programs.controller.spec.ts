import { Test, TestingModule } from '@nestjs/testing';
import { GroupProgramsController } from './group-programs.controller';

describe('GroupProgramsController', () => {
  let controller: GroupProgramsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GroupProgramsController],
    }).compile();

    controller = module.get<GroupProgramsController>(GroupProgramsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
