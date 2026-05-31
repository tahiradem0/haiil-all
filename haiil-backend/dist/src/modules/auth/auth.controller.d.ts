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
    }): Promise<{
        success: boolean;
        hasPaid: boolean;
    }>;
}
