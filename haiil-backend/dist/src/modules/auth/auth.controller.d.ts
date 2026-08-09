import { AuthService } from './auth.service';
export declare class AuthController {
    private readonly authService;
    constructor(authService: AuthService);
    signup(body: any): Promise<{
        access_token: string;
        admin: {
            id: string;
            gymName: string;
            email: string;
            hasPaid: boolean;
        };
    }>;
    login(body: any): Promise<{
        access_token: string;
        admin: {
            id: string;
            gymName: string;
            email: string;
            hasPaid: boolean;
        };
    }>;
    markPaid(body: {
        adminId: string;
        tier?: string;
        price?: number;
    }): Promise<{
        success: boolean;
        hasPaid: boolean;
    }>;
    verifyPayment(body: {
        adminId: string;
        txRef: string;
        tier?: string;
        price?: number;
    }): Promise<{
        success: boolean;
        hasPaid: boolean;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
        hasPaid?: undefined;
    }>;
}
