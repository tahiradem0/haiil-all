import { ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import { GroupProgramsService } from './group-programs.service';
import { PrismaService } from '../../prisma.service';

describe('GroupProgramsService', () => {
  let service: GroupProgramsService;
  const mockPrisma = {
    gymProgram: {
      findUnique: jest.fn(),
      delete: jest.fn(),
      update: jest.fn(),
    },
    gymMember: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
    },
    programEnrollment: {
      findUnique: jest.fn(),
      upsert: jest.fn(),
    },
  };
  const mockJwt = { sign: jest.fn() };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GroupProgramsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: JwtService, useValue: mockJwt },
      ],
    }).compile();

    service = module.get<GroupProgramsService>(GroupProgramsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('prevents gym_admin from deleting another gym program', async () => {
    mockPrisma.gymProgram.findUnique.mockResolvedValueOnce({
      id: 'prog-1',
      gymId: 'gym-other',
    });

    await expect(
      service.deleteProgram('prog-1', { role: 'gym_admin', gymId: 'gym-mine' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('prevents member from enrolling another member', async () => {
    mockPrisma.gymProgram.findUnique.mockResolvedValueOnce({
      id: 'prog-1',
      gymId: 'gym-1',
      maxParticipants: 20,
      _count: { enrollments: 1 },
    });
    mockPrisma.gymMember.findUnique.mockResolvedValueOnce({
      id: '11111111-1111-1111-1111-111111111111',
      gymId: 'gym-1',
      appUserId: 'user-victim',
      phone: '+251911999999',
      email: 'victim@example.com',
    });

    await expect(
      service.enrollMember('prog-1', '11111111-1111-1111-1111-111111111111', {
        role: 'member',
        id: 'user-attacker',
        contact: '+251911000001',
      }),
    ).rejects.toThrow(ForbiddenException);
  });
});
