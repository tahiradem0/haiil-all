import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { MembersService } from './members.service';

const hashPin = (pin: string) => bcrypt.hashSync(pin, 4);

describe('MembersService PIN login', () => {
  const buildService = (prismaOverrides: any = {}) => {
    const prisma: any = {
      gymMember: { findFirst: jest.fn() },
      app_users: {
        findUnique: jest.fn().mockResolvedValue(null),
        findFirst: jest.fn().mockResolvedValue(null),
      },
      user_profiles: { findUnique: jest.fn().mockResolvedValue(null) },
      ...prismaOverrides,
    };
    const jwt: any = { sign: jest.fn().mockReturnValue('signed.jwt.token') };
    const service = new MembersService(prisma, jwt);
    // Silence the mismatch warning in test output.
    (service as any).logger = { warn: jest.fn(), log: jest.fn(), error: jest.fn() };
    return { service, prisma, jwt };
  };

  const linkedMember = {
    id: 'member-linked',
    gymId: 'gym-1',
    name: 'Hamza Adem',
    appUserId: 'user-linked',
    phone: '+251978787960',
    email: 'tahiradem.1997@gmail.com',
    joinDate: new Date('2026-01-01'),
  };

  it('accepts a 4-digit PIN and prefers the member-linked app user', async () => {
    const { service, prisma } = buildService();
    prisma.gymMember.findFirst.mockResolvedValue(linkedMember);
    prisma.app_users.findUnique.mockResolvedValue({
      user_id: 'user-linked',
      password_hash: hashPin('0000'),
    });
    // The ambiguous phone lookup would return a different (wrong) row.
    prisma.app_users.findFirst.mockResolvedValue({
      user_id: 'user-wrong',
      password_hash: hashPin('9999'),
    });

    const result = await service.verifyPin('0978787960', '0000');

    expect(result.appUserId).toBe('user-linked');
    expect(result.access_token).toBe('signed.jwt.token');
    expect(prisma.app_users.findFirst).not.toHaveBeenCalled();
  });

  it('falls back to a deterministic lookup when the member is not linked', async () => {
    const { service, prisma } = buildService();
    prisma.gymMember.findFirst.mockResolvedValue({ ...linkedMember, appUserId: null });
    prisma.app_users.findFirst.mockResolvedValue({
      user_id: 'user-by-phone',
      password_hash: hashPin('0000'),
    });

    const result = await service.verifyPin('0978787960', '0000');

    expect(result.appUserId).toBe('user-by-phone');
    expect(prisma.app_users.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: { created_at: 'asc' } }),
    );
  });

  it('rejects PINs that are not exactly four digits', async () => {
    const { service, prisma } = buildService();

    await expect(service.verifyPin('0978787960', '000')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.verifyPin('0978787960', '00000')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(service.verifyPin('0978787960', '00a0')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.gymMember.findFirst).not.toHaveBeenCalled();
  });

  it('rejects an incorrect PIN and records the failure', async () => {
    const { service, prisma } = buildService();
    prisma.gymMember.findFirst.mockResolvedValue(linkedMember);
    prisma.app_users.findUnique.mockResolvedValue({
      user_id: 'user-linked',
      password_hash: hashPin('0000'),
    });

    await expect(service.verifyPin('0978787960', '1234')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect((service as any).pinFailures.get('+251978787960')).toEqual({
      count: 1,
      lockedUntil: 0,
    });
  });

  it('normalizes local, international and spaced phone formats', async () => {
    for (const contact of ['0978787960', '+251978787960', '978787960', '0978 787 960', '+251 97 878 7960']) {
      const { service, prisma } = buildService();
      prisma.gymMember.findFirst.mockResolvedValue(linkedMember);
      prisma.app_users.findUnique.mockResolvedValue({
        user_id: 'user-linked',
        password_hash: hashPin('0000'),
      });

      const result = await service.verifyPin(contact, '0000');
      expect(result.appUserId).toBe('user-linked');
    }
  });

  it('returns a clear error when the member is unknown', async () => {
    const { service, prisma } = buildService();
    prisma.gymMember.findFirst.mockResolvedValue(null);

    await expect(service.verifyPin('0911000000', '0000')).rejects.toThrow(
      'Member not found',
    );
  });
});
