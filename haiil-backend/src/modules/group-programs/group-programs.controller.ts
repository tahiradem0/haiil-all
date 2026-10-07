import { Controller, Get, Post, Body, Param, Put, Delete } from '@nestjs/common';
import { GroupProgramsService } from './group-programs.service';

@Controller('group-programs')
export class GroupProgramsController {
  constructor(private readonly programsService: GroupProgramsService) {}

  // =====================
  // TRAINERS
  // =====================
  @Get('gym/:gymId/trainers')
  getTrainers(@Param('gymId') gymId: string) {
    return this.programsService.getTrainers(gymId);
  }

  @Get('trainers/:id')
  getTrainerById(@Param('id') id: string) {
    return this.programsService.getTrainerById(id);
  }

  @Post('trainers')
  createTrainer(@Body() data: any) {
    return this.programsService.createTrainer(data);
  }

  @Put('trainers/:id')
  updateTrainer(@Param('id') id: string, @Body() data: any) {
    return this.programsService.updateTrainer(id, data);
  }

  @Delete('trainers/:id')
  deleteTrainer(@Param('id') id: string) {
    return this.programsService.deleteTrainer(id);
  }

  @Post('trainers/login')
  trainerLogin(@Body() data: any) {
    return this.programsService.trainerLogin(data);
  }

  // =====================
  // PROGRAMS
  // =====================
  @Get('gym/:gymId/programs')
  getPrograms(@Param('gymId') gymId: string) {
    return this.programsService.getPrograms(gymId);
  }

  @Get('programs/:id')
  getProgramById(@Param('id') id: string) {
    return this.programsService.getProgramById(id);
  }

  @Post('programs')
  createProgram(@Body() data: any) {
    return this.programsService.createProgram(data);
  }

  @Put('programs/:id')
  updateProgram(@Param('id') id: string, @Body() data: any) {
    return this.programsService.updateProgram(id, data);
  }

  // =====================
  // ENROLLMENTS
  // =====================
  @Post('programs/:programId/enroll/:memberId')
  enrollMember(
    @Param('programId') programId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.programsService.enrollMember(programId, memberId);
  }

  @Delete('programs/:programId/enroll/:memberId')
  dropEnrollment(
    @Param('programId') programId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.programsService.dropEnrollment(programId, memberId);
  }
}
