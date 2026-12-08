import { Controller, Get, Post, Body, Param, Put, Delete, Req, ForbiddenException } from '@nestjs/common';
import { GroupProgramsService } from './group-programs.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

const READ_ROLES = ['member', 'trainer', 'gym_admin', 'superadmin'] as const;
const WRITE_ROLES = ['gym_admin', 'superadmin'] as const;

@Controller('group-programs')
export class GroupProgramsController {
  constructor(private readonly programsService: GroupProgramsService) {}

  // =====================
  // TRAINERS
  // =====================

  // The trainer login screen needs the roster before a token exists, so this
  // endpoint stays public. It never returns passwords.
  @Public()
  @Get('gym/:gymId/trainers')
  getTrainers(@Param('gymId') gymId: string) {
    return this.programsService.getTrainers(gymId);
  }

  @Roles(...READ_ROLES)
  @Get('trainers/:id')
  getTrainerById(@Param('id') id: string, @Req() req: any) {
    return this.programsService.getTrainerById(id, req.user);
  }

  @Roles(...WRITE_ROLES)
  @Post('trainers')
  createTrainer(@Body() data: any, @Req() req: any) {
    return this.programsService.createTrainer(data, req.user);
  }

  @Roles(...WRITE_ROLES, 'trainer')
  @Put('trainers/:id')
  updateTrainer(@Param('id') id: string, @Body() data: any, @Req() req: any) {
    if (req.user?.role === 'trainer' && req.user?.id !== id) {
      throw new ForbiddenException('You can only update your own profile.');
    }
    // Trainers may edit profile fields, never credentials or assignment.
    if (req.user?.role === 'trainer') {
      const { password, gymId, ...profile } = data || {};
      return this.programsService.updateTrainer(id, profile, req.user);
    }
    return this.programsService.updateTrainer(id, data, req.user);
  }

  @Roles(...WRITE_ROLES)
  @Delete('trainers/:id')
  deleteTrainer(@Param('id') id: string, @Req() req: any) {
    return this.programsService.deleteTrainer(id, req.user);
  }

  @Public()
  @Post('trainers/login')
  trainerLogin(@Body() data: any) {
    return this.programsService.trainerLogin(data);
  }

  // =====================
  // PROGRAMS
  // =====================
  @Roles(...READ_ROLES)
  @Get('gym/:gymId/programs')
  getPrograms(@Param('gymId') gymId: string) {
    return this.programsService.getPrograms(gymId);
  }

  @Roles(...READ_ROLES)
  @Get('programs/:id')
  getProgramById(@Param('id') id: string, @Req() req: any) {
    return this.programsService.getProgramById(id, req.user);
  }

  @Roles(...WRITE_ROLES)
  @Post('programs')
  createProgram(@Body() data: any, @Req() req: any) {
    return this.programsService.createProgram(data, req.user);
  }

  @Roles(...WRITE_ROLES)
  @Put('programs/:id')
  updateProgram(@Param('id') id: string, @Body() data: any, @Req() req: any) {
    return this.programsService.updateProgram(id, data, req.user);
  }

  @Roles(...WRITE_ROLES)
  @Delete('programs/:id')
  deleteProgram(@Param('id') id: string, @Req() req: any) {
    return this.programsService.deleteProgram(id, req.user);
  }

  // =====================
  // ENROLLMENTS
  // =====================
  @Roles(...READ_ROLES)
  @Post('programs/:programId/enroll/:memberId')
  enrollMember(
    @Param('programId') programId: string,
    @Param('memberId') memberId: string,
    @Req() req: any,
  ) {
    return this.programsService.enrollMember(programId, memberId, req.user);
  }

  @Roles(...READ_ROLES)
  @Delete('programs/:programId/enroll/:memberId')
  dropEnrollment(
    @Param('programId') programId: string,
    @Param('memberId') memberId: string,
    @Req() req: any,
  ) {
    return this.programsService.dropEnrollment(programId, memberId, req.user);
  }
}
