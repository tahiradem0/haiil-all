import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class GroupProgramsService {
  constructor(private prisma: PrismaService) {}

  // =====================
  // TRAINERS
  // =====================
  async getTrainers(gymId: string) {
    return this.prisma.gymTrainer.findMany({
      where: { gymId, isActive: true },
      include: {
        _count: { select: { classes: true, programs: true } }
      }
    });
  }

  async getTrainerById(id: string) {
    const trainer = await this.prisma.gymTrainer.findUnique({
      where: { id },
      include: { programs: true, classes: true }
    });
    if (!trainer) throw new NotFoundException('Trainer not found');
    return trainer;
  }

  async createTrainer(data: any) {
    return this.prisma.gymTrainer.create({
      data: {
        gymId: data.gymId,
        name: data.name,
        phone: data.phone,
        bio: data.bio,
        avatar: data.avatar,
        specializations: data.specializations,
        certifications: data.certifications,
        password: data.password || '123456', // Default password if none provided
      }
    });
  }

  async updateTrainer(id: string, data: any) {
    return this.prisma.gymTrainer.update({
      where: { id },
      data: {
        name: data.name,
        phone: data.phone,
        bio: data.bio,
        avatar: data.avatar,
        specializations: data.specializations,
        certifications: data.certifications,
        password: data.password
      }
    });
  }

  async deleteTrainer(id: string) {
    return this.prisma.gymTrainer.update({
      where: { id },
      data: { isActive: false }
    });
  }

  async trainerLogin(data: { trainerId: string, password: string }) {
    const trainer = await this.prisma.gymTrainer.findUnique({
      where: { id: data.trainerId }
    });
    
    if (!trainer) throw new NotFoundException('Trainer not found');
    if (trainer.password !== data.password) {
      throw new Error('Invalid credentials');
    }
    
    return {
      success: true,
      trainerId: trainer.id,
      name: trainer.name,
      gymId: trainer.gymId
    };
  }

  // =====================
  // PROGRAMS
  // =====================
  async getPrograms(gymId: string) {
    return this.prisma.gymProgram.findMany({
      where: { gymId, status: 'active' },
      include: {
        trainer: true,
        _count: { select: { enrollments: true, sessions: true } }
      }
    });
  }

  async getProgramById(id: string) {
    const program = await this.prisma.gymProgram.findUnique({
      where: { id },
      include: {
        trainer: true,
        enrollments: { include: { member: true } },
        sessions: { orderBy: { date: 'asc' } }
      }
    });
    if (!program) throw new NotFoundException('Program not found');
    return program;
  }

  async createProgram(data: any) {
    return this.prisma.gymProgram.create({
      data: {
        gymId: data.gymId,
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

  async updateProgram(id: string, data: any) {
    return this.prisma.gymProgram.update({
      where: { id },
      data
    });
  }

  // =====================
  // ENROLLMENTS
  // =====================
  async enrollMember(programId: string, memberId: string) {
    // Check capacity
    const program = await this.prisma.gymProgram.findUnique({
      where: { id: programId },
      include: { _count: { select: { enrollments: { where: { status: 'active' } } } } }
    });
    if (!program) throw new NotFoundException('Program not found');
    
    // Auto waitlist if full (simple logic for now)
    const isFull = program._count.enrollments >= program.maxParticipants;
    const status = isFull ? 'waitlist' : 'active';

    const enrollment = await this.prisma.programEnrollment.upsert({
      where: { programId_memberId: { programId, memberId } },
      update: { status },
      create: { programId, memberId, status }
    });

    if (!isFull) {
      await this.prisma.gymProgram.update({
        where: { id: programId },
        data: { currentEnrolled: { increment: 1 } }
      });
    }

    return enrollment;
  }

  async dropEnrollment(programId: string, memberId: string) {
    const enrollment = await this.prisma.programEnrollment.update({
      where: { programId_memberId: { programId, memberId } },
      data: { status: 'dropped' }
    });

    await this.prisma.gymProgram.update({
      where: { id: programId },
      data: { currentEnrolled: { decrement: 1 } }
    });

    return enrollment;
  }
}
