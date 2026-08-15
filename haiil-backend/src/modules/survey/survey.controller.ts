import { Controller, Post, Body, Get } from '@nestjs/common';
import { SurveyService } from './survey.service';

@Controller('survey')
export class SurveyController {
  constructor(private readonly surveyService: SurveyService) {}

  @Post('submit')
  async submitSurvey(@Body() data: { name: string; language: string; answers: any }) {
    return this.surveyService.submitSurvey(data);
  }

  @Get()
  async getSurveys() {
    return this.surveyService.getSurveys();
  }
}
