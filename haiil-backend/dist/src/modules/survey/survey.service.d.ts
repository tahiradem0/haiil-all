export declare class SurveyService {
    private readonly logger;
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
        name: string;
        language: string;
        answers: import("@prisma/client/runtime/client").JsonValue;
        createdAt: Date;
    }[]>;
}
