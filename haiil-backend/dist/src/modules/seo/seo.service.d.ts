import { PrismaService } from '../../prisma.service';
export declare class SeoService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    generateSocial(data: any): Promise<{
        success: boolean;
        data: any;
        error?: undefined;
    } | {
        success: boolean;
        error: any;
        data?: undefined;
    }>;
    schedulePost(data: any): Promise<{
        success: boolean;
        post: {
            id: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            imageUrl: string | null;
            tags: string;
            topic: string;
            platform: string;
            caption: string;
            imagePrompt: string | null;
            scheduledTime: Date;
            errorLog: string | null;
        };
        error?: undefined;
    } | {
        success: boolean;
        error: any;
        post?: undefined;
    }>;
    getScheduledPosts(): Promise<{
        success: boolean;
        posts: {
            postDate: string;
            generatedData: {
                caption: string;
                tags: any;
                imagePrompt: string | null;
            } | null;
            id: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            imageUrl: string | null;
            tags: string;
            topic: string;
            platform: string;
            caption: string;
            imagePrompt: string | null;
            scheduledTime: Date;
            errorLog: string | null;
        }[];
        error?: undefined;
    } | {
        success: boolean;
        error: any;
        posts?: undefined;
    }>;
    updateScheduledPost(id: string, data: any): Promise<{
        success: boolean;
        post: {
            postDate: string;
            id: string;
            phone: string | null;
            createdAt: Date;
            updatedAt: Date;
            status: string;
            imageUrl: string | null;
            tags: string;
            topic: string;
            platform: string;
            caption: string;
            imagePrompt: string | null;
            scheduledTime: Date;
            errorLog: string | null;
        };
        error?: undefined;
    } | {
        success: boolean;
        error: any;
        post?: undefined;
    }>;
    deleteScheduledPost(id: string): Promise<{
        success: boolean;
        error?: undefined;
    } | {
        success: boolean;
        error: any;
    }>;
    handleCron(): Promise<void>;
}
