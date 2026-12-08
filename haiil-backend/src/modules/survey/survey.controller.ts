import { Controller, Post, Body, Get } from '@nestjs/common';
import { SurveyService } from './survey.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('survey')
export class SurveyController {
  constructor(private readonly surveyService: SurveyService) {}

  @Public()
  @Post('submit')
  async submitSurvey(@Body() data: { name: string; language: string; answers: any }) {
    return this.surveyService.submitSurvey(data);
  }

  @Roles('superadmin')
  @Get()
  async getSurveys() {
    return this.surveyService.getSurveys();
  }
}
