import { PrismaService } from '../../prisma.service';
export declare class HardwareService {
    private prisma;
    private readonly logger;
    private manualUnlockState;
    constructor(prisma: PrismaService);
    getActiveUsers(gymId: string): Promise<string[]>;
    logCheckIn(gymId: string, userId: string): Promise<{
        success: boolean;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
    }>;
    getDoorStatus(gymId: string): {
        status: string;
    };
    triggerUnlock(gymId: string): {
        success: boolean;
    };
}
