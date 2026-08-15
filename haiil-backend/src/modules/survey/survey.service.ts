import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

@Injectable()
export class SurveyService {
  private readonly logger = new Logger(SurveyService.name);

  async submitSurvey(data: { name: string; language: string; answers: any }) {
    try {
      const surveyResponse = await prisma.surveyResponse.create({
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
    return prisma.surveyResponse.findMany({
      orderBy: { createdAt: 'desc' },
    });
  }
}
