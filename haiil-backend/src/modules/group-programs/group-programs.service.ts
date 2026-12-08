import {
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'crypto';
import { PrismaService } from '../../prisma.service';

// Password is never returned to clients.
const TRAINER_PUBLIC_FIELDS = {
  id: true,
  gymId: true,
  name: true,
  phone: true,
  specializations: true,
  bio: true,
  avatar: true,
  certifications: true,
  rating: true,
  hireDate: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class GroupProgramsService {
  constructor(
    private prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) { }

  // =====================
  // TRAINERS
  // =====================
  async getTrainers(gymId: string) {
    return this.prisma.gymTrainer.findMany({
      where: { gymId, isActive: true },
      select: {
        ...TRAINER_PUBLIC_FIELDS,
        _count: { select: { classes: true, programs: true } },
      },
    });
  }

  async getTrainerById(id: string, user?: any) {
    if (user?.role === 'trainer' && user?.id !== id) {
      throw new ForbiddenException('You can only view your own trainer profile.');
    }
    const trainer = await this.prisma.gymTrainer.findUnique({
      where: { id },
      select: {
        ...TRAINER_PUBLIC_FIELDS,
        programs: true,
        classes: true,
      },
    });
    if (!trainer) throw new NotFoundException('Trainer not found');
    if (user?.role === 'gym_admin' && trainer.gymId !== user.gymId) {
      throw new ForbiddenException('You can only access trainers in your own gym.');
    }
    return trainer;
  }

  async createTrainer(data: any, user?: any) {
    const targetGymId = user?.role === 'gym_admin' ? user.gymId : data.gymId;
    const rawPassword = data.password || crypto.randomInt(10000000, 99999999).toString();
    const trainer = await this.prisma.gymTrainer.create({
      data: {
        gymId: targetGymId,
        name: data.name,
        phone: data.phone,
        bio: data.bio,
        avatar: data.avatar,
        specializations: data.specializations,
        certifications: data.certifications,
        password: await bcrypt.hash(rawPassword, 10),
      },
      select: TRAINER_PUBLIC_FIELDS,
    });
    // Returned once so the gym admin can hand it to the trainer.
    return { ...trainer, initialPassword: data.password ? undefined : rawPassword };
  }

  async updateTrainer(id: string, data: any, user?: any) {
    const existing = await this.prisma.gymTrainer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Trainer not found');
    if (user?.role === 'gym_admin' && existing.gymId !== user.gymId) {
      throw new ForbiddenException('You can only update trainers in your own gym.');
    }
    if (user?.role === 'trainer' && existing.id !== user.id) {
      throw new ForbiddenException('You can only update your own profile.');
    }
    const update: any = {
      name: data.name,
      phone: data.phone,
      bio: data.bio,
      avatar: data.avatar,
      specializations: data.specializations,
      certifications: data.certifications,
    };
    if (data.password) {
      update.password = await bcrypt.hash(data.password, 10);
    }
    return this.prisma.gymTrainer.update({
      where: { id },
      data: update,
      select: TRAINER_PUBLIC_FIELDS,
    });
  }

  async deleteTrainer(id: string, user?: any) {
    const existing = await this.prisma.gymTrainer.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Trainer not found');
    if (user?.role === 'gym_admin' && existing.gymId !== user.gymId) {
      throw new ForbiddenException('You can only remove trainers from your own gym.');
    }
    return this.prisma.gymTrainer.update({
      where: { id },
      data: { isActive: false }
    });
  }

  async trainerLogin(data: { trainerId: string, password: string }) {
    const trainer = await this.prisma.gymTrainer.findUnique({
      where: { id: data.trainerId }
    });

    if (!trainer || !trainer.password) {
      throw new UnauthorizedException('Invalid credentials');
    }

    const looksHashed = /^\$2[aby]\$/.test(trainer.password);
    const matches = looksHashed
      ? await bcrypt.compare(data.password, trainer.password)
      : trainer.password === data.password;

    if (!matches) {
      throw new UnauthorizedException('Invalid credentials');
    }

    // Upgrade legacy plaintext passwords on successful login.
    if (!looksHashed) {
      await this.prisma.gymTrainer.update({
        where: { id: trainer.id },
        data: { password: await bcrypt.hash(data.password, 10) },
      });
    }

    const access_token = this.jwtService.sign(
      {
        sub: trainer.id,
        gymId: trainer.gymId,
        role: 'trainer',
      },
      { expiresIn: '7d' },
    );

    return {
      success: true,
      trainerId: trainer.id,
      name: trainer.name,
      gymId: trainer.gymId,
      access_token,
    };
  }

  // =====================
  // PROGRAMS
  // =====================
  async getPrograms(gymId: string) {
    return this.prisma.gymProgram.findMany({
      where: { gymId, status: 'active' },
      include: {
        trainer: { select: TRAINER_PUBLIC_FIELDS },
        _count: { select: { enrollments: true, sessions: true } }
      }
    });
  }

  async getProgramById(id: string, user?: any) {
    const program = await this.prisma.gymProgram.findUnique({
      where: { id },
      include: {
        trainer: { select: TRAINER_PUBLIC_FIELDS },
        enrollments: { include: { member: true } },
        sessions: { orderBy: { date: 'asc' } }
      }
    });
    if (!program) throw new NotFoundException('Program not found');
    if ((user?.role === 'gym_admin' || user?.role === 'trainer') && program.gymId !== user.gymId) {
      throw new ForbiddenException('You can only access programs in your own gym.');
    }
    return program;
  }

  async createProgram(data: any, user?: any) {
    const targetGymId = user?.role === 'gym_admin' ? user.gymId : data.gymId;
    return this.prisma.gymProgram.create({
      data: {
        gymId: targetGymId,
        trainerId: data.trainerId,
        name: data.name,
        description: data.description,
        type: data.type,
        difficulty: data.difficulty,
        maxParticipants: data.maxParticipants,
        schedule: data.schedule,
        isPremium: data.isPremium,
        extraPrice: data.extraPrice,
        startDate: data.startDate ? new Date(data.startDate) : null,
        endDate: data.endDate ? new Date(data.endDate) : null,
        imageUrl: data.imageUrl,
        tags: data.tags,
        reminderHours: data.reminderHours || 4
      }
    });
  }

  async updateProgram(id: string, data: any, user?: any) {
    const existing = await this.prisma.gymProgram.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Program not found');
    if (user?.role === 'gym_admin' && existing.gymId !== user.gymId) {
      throw new ForbiddenException('You can only update programs in your own gym.');
    }
    const { gymId: _ignoredGymId, ...safeData } = data || {};
    return this.prisma.gymProgram.update({
      where: { id },
      data: safeData
    });
  }

  async deleteProgram(id: string, user?: any) {
    const existing = await this.prisma.gymProgram.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Program not found');
    if (user?.role === 'gym_admin' && existing.gymId !== user.gymId) {
      throw new ForbiddenException('You can only delete programs in your own gym.');
    }
    await this.prisma.gymProgram.delete({ where: { id } });
    return { success: true, message: 'Program deleted' };
  }

  // =====================
  // ENROLLMENTS
  // =====================
  private canonicalContact(raw: unknown): string {
    const clean = String(raw || '').trim();
    if (!clean) return '';
    if (clean.includes('@')) return clean.toLowerCase();
    const compact = clean.replace(/[\s\-()]/g, '');
    if (/^0[79]\d{8}$/.test(compact)) return `+251${compact.slice(1)}`;
    if (/^251[79]\d{8}$/.test(compact)) return `+${compact}`;
    return compact;
  }

  private async resolveMemberForProgram(
    memberIdOrContact: string,
    gymId: string,
    user?: any,
  ): Promise<string> {
    const clean = String(memberIdOrContact || '').trim();
    if (!clean) throw new NotFoundException('Member identifier required');

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean);
    let member: any = null;
    if (isUuid) {
      const byId = await this.prisma.gymMember.findUnique({ where: { id: clean } });
      if (byId) member = byId;
    }

    if (!member) {
      const altPhone = clean.startsWith('+251')
        ? '0' + clean.slice(4)
        : clean.startsWith('0')
          ? '+251' + clean.slice(1)
          : clean;
      const orClauses: any[] = [
        { phone: clean },
        { phone: altPhone },
        { email: { equals: clean, mode: 'insensitive' } },
      ];
      if (isUuid) orClauses.unshift({ appUserId: clean });

      member = await this.prisma.gymMember.findFirst({
        where: { gymId, OR: orClauses },
      });

      if (!member && user?.role !== 'gym_admin') {
        member = await this.prisma.gymMember.findFirst({ where: { OR: orClauses } });
      }
    }

    if (!member) throw new NotFoundException('Member not found for enrollment');
    if (user?.role === 'gym_admin' && member.gymId !== user.gymId) {
      throw new ForbiddenException('You can only manage enrollments for members of your own gym.');
    }
    if (user?.role === 'member') {
      const matchesAppUser = Boolean(user.id && member.appUserId === user.id);
      const userCanon = this.canonicalContact(user.contact);
      const matchesContact = Boolean(
        userCanon &&
          (this.canonicalContact(member.phone) === userCanon ||
            this.canonicalContact(member.email) === userCanon),
      );
      if (!matchesAppUser && !matchesContact) {
        throw new ForbiddenException('You can only manage your own program enrollment.');
      }
    }
    return member.id;
  }

  async enrollMember(programId: string, memberId: string, user?: any) {
    const program = await this.prisma.gymProgram.findUnique({
      where: { id: programId },
      include: { _count: { select: { enrollments: { where: { status: 'active' } } } } },
    });
    if (!program) throw new NotFoundException('Program not found');
    if (user?.role === 'gym_admin' && program.gymId !== user.gymId) {
      throw new ForbiddenException('You can only manage programs in your own gym.');
    }

    const resolvedMemberId = await this.resolveMemberForProgram(memberId, program.gymId, user);
    const existing = await this.prisma.programEnrollment.findUnique({
      where: { programId_memberId: { programId, memberId: resolvedMemberId } },
    });

    if (existing?.status === 'active') {
      return existing;
    }

    const isFull = program._count.enrollments >= program.maxParticipants;
    const status = isFull ? 'waitlist' : 'active';

    const enrollment = await this.prisma.programEnrollment.upsert({
      where: { programId_memberId: { programId, memberId: resolvedMemberId } },
      update: { status },
      create: { programId, memberId: resolvedMemberId, status },
    });

    if (!isFull) {
      await this.prisma.gymProgram.update({
        where: { id: programId },
        data: { currentEnrolled: { increment: 1 } },
      });
    }

    return enrollment;
  }

  async dropEnrollment(programId: string, memberId: string, user?: any) {
    const program = await this.prisma.gymProgram.findUnique({ where: { id: programId } });
    if (!program) throw new NotFoundException('Program not found');
    if (user?.role === 'gym_admin' && program.gymId !== user.gymId) {
      throw new ForbiddenException('You can only manage programs in your own gym.');
    }

    const resolvedMemberId = await this.resolveMemberForProgram(memberId, program.gymId, user);
    const existing = await this.prisma.programEnrollment.findUnique({
      where: { programId_memberId: { programId, memberId: resolvedMemberId } },
    });

    if (!existing || existing.status === 'dropped') {
      return existing || { programId, memberId: resolvedMemberId, status: 'dropped' };
    }

    const wasActive = existing.status === 'active';
    const enrollment = await this.prisma.programEnrollment.update({
      where: { programId_memberId: { programId, memberId: resolvedMemberId } },
      data: { status: 'dropped' },
    });

    if (wasActive && program.currentEnrolled > 0) {
      await this.prisma.gymProgram.update({
        where: { id: programId },
        data: { currentEnrolled: { decrement: 1 } },
      });
    }

    return enrollment;
  }
}
