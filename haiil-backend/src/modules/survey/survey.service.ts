import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma.service';

@Injectable()
export class SurveyService {
  private readonly logger = new Logger(SurveyService.name);

  constructor(private readonly prisma: PrismaService) {}

  async submitSurvey(data: { name: string; language: string; answers: any }) {
    try {
      const surveyResponse = await this.prisma.surveyResponse.create({
        data: {
          name: data.name,
          language: data.language || 'English',
          answers: data.answers,
        },
      });
      return { success: true, id: surveyResponse.id };
    } catch (error) {
      this.logger.error('Failed to submit survey', error);
      throw new Error('Could not submit survey');
    }
  }

  async getSurveys() {
    return this.prisma.surveyResponse.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }
}
