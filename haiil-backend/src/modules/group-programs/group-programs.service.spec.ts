import { Test, TestingModule } from '@nestjs/testing';
import { GroupProgramsService } from './group-programs.service';

describe('GroupProgramsService', () => {
  let service: GroupProgramsService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [GroupProgramsService],
    }).compile();

    service = module.get<GroupProgramsService>(GroupProgramsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
