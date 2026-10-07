import { SeoService } from './seo.service';
export declare class SeoController {
    private readonly seoService;
    constructor(seoService: SeoService);
    schedulePost(body: any): Promise<{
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
    updateScheduledPost(id: string, body: any): Promise<{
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
}
