import { SurveyService } from './survey.service';
export declare class SurveyController {
    private readonly surveyService;
    constructor(surveyService: SurveyService);
    submitSurvey(data: {
        name: string;
        language: string;
        answers: any;
    }): Promise<{
        success: boolean;
        id: string;
    }>;
    getSurveys(): Promise<{
        id: string;
        createdAt: Date;
        name: string;
        language: string;
        answers: import("@prisma/client/runtime/client").JsonValue;
    }[]>;
}
