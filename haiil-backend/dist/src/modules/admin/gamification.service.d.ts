import { PrismaService } from '../../prisma.service';
export declare class GamificationService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getRules(): Promise<({
        gym: {
            gymName: string;
            address: string;
        } | null;
    } & {
        id: string;
        gymId: string | null;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        targetDays: number;
        reward: string;
    })[]>;
    getRule(id: string): Promise<{
        id: string;
        gymId: string | null;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        targetDays: number;
        reward: string;
    } | null>;
    createRule(title: string, targetDays: number, reward: string, gymId?: string): Promise<{
        id: string;
        gymId: string | null;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        targetDays: number;
        reward: string;
    }>;
    updateRule(id: string, updates: any): Promise<{
        id: string;
        gymId: string | null;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        targetDays: number;
        reward: string;
    }>;
    deleteRule(id: string): Promise<{
        id: string;
        gymId: string | null;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        title: string;
        targetDays: number;
        reward: string;
    }>;
    getRewardLogs(): Promise<({
        gym: {
            gymName: string;
            address: string;
        };
        user: {
            name: string;
            email: string;
            phone: string | null;
        };
        rule: {
            id: string;
            gymId: string | null;
            status: string;
            createdAt: Date;
            updatedAt: Date;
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
    toggleDeliveryStatus(logId: string, isDelivered: boolean): Promise<{
        id: string;
        gymId: string;
        userId: string;
        ruleId: string;
        isDelivered: boolean;
        issuedAt: Date;
    }>;
    getNextRewardForUser(userId: string): Promise<{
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
