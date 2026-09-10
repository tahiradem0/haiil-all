import { HardwareService } from './hardware.service';
export declare class HardwareController {
    private readonly hardwareService;
    constructor(hardwareService: HardwareService);
    getActiveUsers(gymId: string): Promise<any[]>;
    logCheckIn(body: {
        gymId: string;
        userId: string;
    }): Promise<{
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
    triggerUnlock(body: {
        gymId: string;
    }): {
        success: boolean;
    };
}
