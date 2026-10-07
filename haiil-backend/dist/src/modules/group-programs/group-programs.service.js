"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupProgramsService = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../../prisma.service");
let GroupProgramsService = class GroupProgramsService {
    prisma;
    constructor(prisma) {
        this.prisma = prisma;
    }
    async getTrainers(gymId) {
        return this.prisma.gymTrainer.findMany({
            where: { gymId, isActive: true },
            include: {
                _count: { select: { classes: true, programs: true } }
            }
        });
    }
    async getTrainerById(id) {
        const trainer = await this.prisma.gymTrainer.findUnique({
            where: { id },
            include: { programs: true, classes: true }
        });
        if (!trainer)
            throw new common_1.NotFoundException('Trainer not found');
        return trainer;
    }
    async createTrainer(data) {
        return this.prisma.gymTrainer.create({
            data: {
                gymId: data.gymId,
                name: data.name,
                phone: data.phone,
                bio: data.bio,
                avatar: data.avatar,
                specializations: data.specializations,
                certifications: data.certifications,
                password: data.password || '123456',
            }
        });
    }
    async updateTrainer(id, data) {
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
    async deleteTrainer(id) {
        return this.prisma.gymTrainer.update({
            where: { id },
            data: { isActive: false }
        });
    }
    async trainerLogin(data) {
        const trainer = await this.prisma.gymTrainer.findUnique({
            where: { id: data.trainerId }
        });
        if (!trainer)
            throw new common_1.NotFoundException('Trainer not found');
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
    async getPrograms(gymId) {
        return this.prisma.gymProgram.findMany({
            where: { gymId, status: 'active' },
            include: {
                trainer: true,
                _count: { select: { enrollments: true, sessions: true } }
            }
        });
    }
    async getProgramById(id) {
        const program = await this.prisma.gymProgram.findUnique({
            where: { id },
            include: {
                trainer: true,
                enrollments: { include: { member: true } },
                sessions: { orderBy: { date: 'asc' } }
            }
        });
        if (!program)
            throw new common_1.NotFoundException('Program not found');
        return program;
    }
    async createProgram(data) {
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
    async updateProgram(id, data) {
        return this.prisma.gymProgram.update({
            where: { id },
            data
        });
    }
    async enrollMember(programId, memberId) {
        const program = await this.prisma.gymProgram.findUnique({
            where: { id: programId },
            include: { _count: { select: { enrollments: { where: { status: 'active' } } } } }
        });
        if (!program)
            throw new common_1.NotFoundException('Program not found');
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
    async dropEnrollment(programId, memberId) {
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
};
exports.GroupProgramsService = GroupProgramsService;
exports.GroupProgramsService = GroupProgramsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], GroupProgramsService);
//# sourceMappingURL=group-programs.service.js.map