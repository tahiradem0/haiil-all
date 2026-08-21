import { SeoService } from './seo.service';
export declare class SeoController {
    private readonly seoService;
    constructor(seoService: SeoService);
    schedulePost(body: any): Promise<{
        success: boolean;
        post: {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            imageUrl: string | null;
            phone: string | null;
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
    generateSocial(body: any): Promise<{
        success: boolean;
        data: any;
        error?: undefined;
    } | {
        success: boolean;
        error: any;
        data?: undefined;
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
            status: string;
            createdAt: Date;
            updatedAt: Date;
            imageUrl: string | null;
            phone: string | null;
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
    updateScheduledPost(id: string, body: any): Promise<{
        success: boolean;
        post: {
            postDate: string;
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            imageUrl: string | null;
            phone: string | null;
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
}
