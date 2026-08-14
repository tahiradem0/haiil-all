import { PrismaService } from '../../../prisma.service';
export declare class AffiliateEventsListener {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    handleOrderCompletedEvent(payload: {
        orderId: string;
        referralCode?: string;
        amount: number;
    }): Promise<void>;
    handleGymRegisteredEvent(payload: {
        gymId: string;
        referralCode?: string;
    }): Promise<void>;
}
