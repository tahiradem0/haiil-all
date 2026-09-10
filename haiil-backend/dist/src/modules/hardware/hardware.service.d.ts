import { PrismaService } from '../../prisma.service';
export declare class HardwareService {
    private prisma;
    private readonly logger;
    private manualUnlockState;
    constructor(prisma: PrismaService);
    getActiveUsers(gymId: string): Promise<any[]>;
    logCheckIn(gymId: string, userId: string): Promise<{
        success: boolean;
        message: string;
        memberName?: undefined;
        gymName?: undefined;
    } | {
        success: boolean;
        memberName: string;
        gymName: string;
        message?: undefined;
    }>;
    getDoorStatus(gymId: string): {
        status: string;
    };
    triggerUnlock(gymId: string): {
        success: boolean;
    };
}
