import { HardwareService } from './hardware.service';
export declare class HardwareController {
    private readonly hardwareService;
    constructor(hardwareService: HardwareService);
    getActiveUsers(gymId: string): Promise<string[]>;
    logCheckIn(body: {
        gymId: string;
        userId: string;
    }): Promise<{
        success: boolean;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
    }>;
    getDoorStatus(gymId: string): {
        status: string;
    };
    triggerUnlock(body: {
        gymId: string;
    }): {
        success: boolean;
    };
}
