import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { GroupProgramsController } from './group-programs.controller';
import { GroupProgramsService } from './group-programs.service';

describe('GroupProgramsController', () => {
  let controller: GroupProgramsController;
  const mockService = {
    getTrainers: jest.fn(),
    getTrainerById: jest.fn(),
    createTrainer: jest.fn(),
    updateTrainer: jest.fn(),
    deleteTrainer: jest.fn(),
    trainerLogin: jest.fn(),
    getPrograms: jest.fn(),
    getProgramById: jest.fn(),
    createProgram: jest.fn(),
    updateProgram: jest.fn(),
    deleteProgram: jest.fn(),
    enrollMember: jest.fn(),
    dropEnrollment: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GroupProgramsController],
      providers: [{ provide: GroupProgramsService, useValue: mockService }],
    }).compile();

    controller = module.get<GroupProgramsController>(GroupProgramsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('blocks a trainer from updating another trainer profile', () => {
    expect(() =>
      controller.updateTrainer('trainer-b', { phone: '0911000000' }, {
        user: { id: 'trainer-a', role: 'trainer' },
      }),
    ).toThrow(ForbiddenException);
  });

  it('forwards program deletion with caller context', async () => {
    mockService.deleteProgram.mockResolvedValueOnce({ success: true });
    const req = { user: { id: 'gym-1', role: 'gym_admin', gymId: 'gym-1' } };
    await controller.deleteProgram('prog-1', req);
    expect(mockService.deleteProgram).toHaveBeenCalledWith('prog-1', req.user);
  });
});
