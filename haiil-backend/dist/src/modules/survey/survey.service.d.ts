import { PrismaService } from '../../prisma.service';
export declare class SurveyService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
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
