import { GamificationService } from './gamification.service';
export declare class GamificationController {
    private readonly gamificationService;
    constructor(gamificationService: GamificationService);
    getRules(): Promise<({
        gym: {
            gymName: string;
            address: string;
        } | null;
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        gymId: string | null;
        status: string;
        title: string;
        targetDays: number;
        reward: string;
    })[]>;
    createRule(title: string, targetDays: number, reward: string, gymId?: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        gymId: string | null;
        status: string;
        title: string;
        targetDays: number;
        reward: string;
    }>;
    updateRule(id: string, updates: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        gymId: string | null;
        status: string;
        title: string;
        targetDays: number;
        reward: string;
    }>;
    deleteRule(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        gymId: string | null;
        status: string;
        title: string;
        targetDays: number;
        reward: string;
    }>;
    getLogs(): Promise<({
        gym: {
            gymName: string;
            address: string;
        };
        user: {
            email: string;
            phone: string | null;
            name: string;
        };
        rule: {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            gymId: string | null;
            status: string;
            title: string;
            targetDays: number;
            reward: string;
        };
    } & {
        id: string;
        gymId: string;
        userId: string;
        ruleId: string;
        isDelivered: boolean;
        issuedAt: Date;
    })[]>;
    toggleDeliveryStatus(id: string, isDelivered: boolean): Promise<{
        id: string;
        gymId: string;
        userId: string;
        ruleId: string;
        isDelivered: boolean;
        issuedAt: Date;
    }>;
    getNextReward(userId: string): Promise<{
        currentStreak: number;
        nextRule: {
            id: string;
            title: string;
            targetDays: number;
            reward: string;
            daysLeft: number;
            progress: number;
            gymName: string | null;
        } | null;
    }>;
}
