import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../../prisma.service';
export declare class AuthService {
    private readonly prisma;
    private readonly jwtService;
    constructor(prisma: PrismaService, jwtService: JwtService);
    signup(data: any): Promise<{
        access_token: string;
        admin: {
            id: string;
            gymName: string;
            email: string;
            hasPaid: boolean;
        };
    }>;
    login(data: any): Promise<{
        access_token: string;
        admin: {
            id: string;
            gymName: string;
            email: string;
            hasPaid: boolean;
        };
    }>;
    markPaid(adminId: string, tier?: string, price?: number): Promise<{
        success: boolean;
        hasPaid: boolean;
    }>;
    verifyPayment(adminId: string, txRef: string, tier?: string, price?: number): Promise<{
        success: boolean;
        hasPaid: boolean;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
        hasPaid?: undefined;
    }>;
}
