import { PrismaService } from '../../prisma.service';
export declare class MembersService {
    private prisma;
    private resend;
    constructor(prisma: PrismaService);
    syncAppUsers(): Promise<{
        synced: number;
    }>;
    generateQrPass(contact: string): Promise<{
        success: boolean;
        token: any;
        expiresAt: number;
        gymName: string;
    }>;
    scanQrPass(qrToken: string, gymId: string): Promise<{
        success: boolean;
        message: string;
        memberName: string;
    }>;
    addMember(gymId: string, name: string, phone: string, email: string | undefined, plan: string, duration: number): Promise<{
        message: string;
        memberId: string;
        billId: string;
    }>;
    requestOtp(contact: string): Promise<{
        message: string;
    }>;
    verifyCode(contact: string, code: string): Promise<{
        message: string;
        memberId: string;
        hasPin: boolean;
        hasProfile: boolean;
    }>;
    setPin(contact: string, pin: string): Promise<{
        message: string;
    }>;
    verifyPin(contact: string, pin: string): Promise<{
        message: string;
        memberId: string;
        appUserId: string;
    }>;
    getMembersByGym(gymId: string): Promise<{
        id: string;
        name: string;
        phone: string;
        email: string;
        plan: string;
        planDuration: string;
        planExpiry: string;
        appLinked: boolean;
        haiilUserId: string | null;
        status: string;
        joinDate: string;
        visits: number;
        paymentStatus: string;
        lastPayment: string | null;
        billAmount: number;
        billPlan: string;
        paidAt: string | null;
        checkedIn: boolean;
        lastCheckIn: string;
        workoutStats: {
            currentStreak: number | null;
            totalSessions: number | null;
            lastWorkout: string;
        };
    }[]>;
    handleMidnightCheckInReset(): Promise<void>;
    deleteMemberById(id: string): Promise<{
        message: string;
    }>;
    toggleFreeze(id: string): Promise<{
        message: string;
        status: string;
    }>;
    changePlan(id: string, planName: string, duration: number): Promise<{
        message: string;
    }>;
    getPendingBillsByPhone(contact: string): Promise<{
        id: string;
        gymName: string;
        amount: number;
        plan: string;
        duration: number;
        status: string;
        paidAt: Date | null;
        dueDate: Date;
        createdAt: Date;
    }[]>;
    payBill(billId: string, appUserId?: string): Promise<{
        message: string;
    }>;
    private sendSMS;
    private sendEmail;
    getGymProfile(gymId: string): Promise<{
        id: string;
        gymName: string;
        email: string;
        phone: string;
        address: string;
        maxCapacity: number;
        openingTime: string;
        closingTime: string;
        logoUrl: string | null;
        gallery: string[];
        additionalPhones: string[];
        additionalEmails: string[];
        latitude: number | null;
        longitude: number | null;
        invoices: {
            id: string;
            date: string;
            amount: string;
            status: string;
        }[];
        haiilPlan: {
            tier: string;
            price: number;
            nextPayment: string;
            features: string[];
        };
    }>;
    updateGymProfile(gymId: string, gymName: string, phone: string, address: string, maxCapacity: number, openingTime: string, closingTime: string, logoUrl?: string, gallery?: string[], additionalPhones?: string[], additionalEmails?: string[], latitude?: number, longitude?: number): Promise<{
        id: string;
        gymName: string;
        email: string;
        phone: string;
        address: string;
        maxCapacity: number;
        openingTime: string;
        closingTime: string;
        logoUrl: string | null;
        gallery: string[];
        additionalPhones: string[];
        additionalEmails: string[];
        latitude: number | null;
        longitude: number | null;
    }>;
    getPlansByGym(gymId: string): Promise<{
        id: string;
        gymId: string;
        currency: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        duration: string;
        active: boolean;
        price: number;
        features: string[];
    }[]>;
    addPlan(gymId: string, data: {
        name: string;
        price: number;
        currency?: string;
        duration?: string;
        features?: string[];
    }): Promise<{
        id: string;
        gymId: string;
        currency: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        duration: string;
        active: boolean;
        price: number;
        features: string[];
    }>;
    updatePlan(planId: string, data: {
        name?: string;
        price?: number;
        currency?: string;
        duration?: string;
        features?: string[];
        active?: boolean;
    }): Promise<{
        id: string;
        gymId: string;
        currency: string;
        createdAt: Date;
        name: string;
        updatedAt: Date;
        duration: string;
        active: boolean;
        price: number;
        features: string[];
    }>;
    deletePlan(planId: string): Promise<{
        message: string;
    }>;
    getTransactionsByGym(gymId: string): Promise<{
        id: string;
        member: string;
        phone: string;
        amount: number;
        type: string;
        duration: string;
        date: string;
        month: string;
        status: string;
        method: string;
    }[]>;
    calculateNewDueDate(currentDueDate: Date | null | undefined, monthsToAdd: number): Date;
    recordCashPayment(gymId: string, memberName: string, phone: string, planId: string, months: number, amount: number): Promise<{
        message: string;
        billId: string;
    }>;
    saveOnboardingProfile(contact: string, profile: any): Promise<{
        message: string;
        profile: {
            allergies: string[];
            disliked_foods: string[];
            restrictions: string[];
            goal: string | null;
            food_culture: string | null;
            user_id: string;
            age: number | null;
            date_of_birth: Date | null;
            sex: string | null;
            height_cm: number | null;
            weight_kg: number | null;
            target_weight_kg: number | null;
            waist_cm: number | null;
            chest_cm: number | null;
            body_fat_percentage: number | null;
            neck_cm: number | null;
            hip_cm: number | null;
            fitness_level: number | null;
            training_days: string | null;
            meals_per_day: string | null;
            conditions: string[];
            injuries: string[];
            gym_name: string | null;
            avatar_color: string | null;
            equipment_access: string[];
            hydration_factors: string[];
            exercise_profiled: boolean | null;
            nutrition_profiled: boolean | null;
            streak: number | null;
            missed_days_this_month: number | null;
            daily_budget: string | null;
            meals_today_override: number | null;
            current_sickness: string[];
            weekly_feedback: import("@prisma/client/runtime/client").JsonValue | null;
            last_miss_month: string | null;
            total_workouts: number | null;
            updated_at: Date | null;
            rest_days: string[];
            custom_split: import("@prisma/client/runtime/client").JsonValue | null;
        };
    }>;
    getMobileUserProfile(contact: string): Promise<{
        error: string;
        success?: undefined;
        message?: undefined;
        id?: undefined;
        name?: undefined;
        email?: undefined;
        phone?: undefined;
        stats?: undefined;
        schedule?: undefined;
        personal?: undefined;
        gym?: undefined;
    } | {
        success: boolean;
        message: string;
        error?: undefined;
        id?: undefined;
        name?: undefined;
        email?: undefined;
        phone?: undefined;
        stats?: undefined;
        schedule?: undefined;
        personal?: undefined;
        gym?: undefined;
    } | {
        id: string;
        name: string;
        email: string;
        phone: string | null;
        stats: {
            streak: number;
            totalWorkouts: number;
            attendance: number;
            weight: number | null;
            height: number | null;
            waist: number | null;
            chest: any;
            bodyFat: any;
            goal: string | null;
            hydrationFactors: any;
            todayHydrationMl: any;
            todayCaloriesBurned: number;
            todayWorkoutDone: number;
        };
        schedule: {
            customSplit: any;
            trainingDays: any;
        };
        personal: {
            age: number | null;
            dateOfBirth: any;
            avatarColor: any;
        };
        gym: {
            name: any;
            membershipType: string;
            memberSince: string;
            monthlyFee: number;
            nextPaymentDate: string;
            capacity: number;
            maxCapacity: number;
        };
        error?: undefined;
        success?: undefined;
        message?: undefined;
    }>;
    updateMobileUserProfile(contact: string, data: {
        name?: string;
        email?: string;
        daily_budget?: string;
        meals_today_override?: number;
        current_sickness?: string[];
        weekly_feedback?: any;
    }): Promise<{
        message: string;
        user: {
            id: string;
            name: string;
            email: string;
            phone: string | null;
        };
    }>;
    updateBiometrics(contact: string, data: {
        weight?: number;
        height?: number;
        waist?: number;
        chest?: number;
        bodyFat?: number;
        goal?: string;
    }): Promise<{
        message: string;
        stats: {
            weight: number | null;
            height: number | null;
            waist: number | null;
            chest: number | null;
            bodyFat: number | null;
            goal: string | null;
        };
    }>;
    logHydration(contact: string, amount_ml: number): Promise<{
        message: string;
    }>;
    updateWeeklySchedule(contact: string, schedule: any): Promise<{
        message: string;
        trainingDays: number;
        restDays: string[];
        schedule: any;
    }>;
    updateBirthday(contact: string, dateOfBirth: string): Promise<{
        message: string;
        age: number;
    }>;
    initializeChapaPayment(billId: string, returnUrl: string): Promise<{
        checkout_url: any;
        tx_ref: string;
    }>;
    verifyChapaPayment(txRef: string, billId: string): Promise<{
        status: string;
    }>;
    handleChapaReturn(txRef: string, billId: string, appReturnUrl?: string): Promise<string>;
    checkInMember(contact?: string, memberId?: string): Promise<{
        success: boolean;
        member: any;
    }>;
    updateAvatarColor(contact: string, avatarColor: string): Promise<{
        success: boolean;
    }>;
    getAttendanceLogs(contact: string): Promise<{
        date: string;
        attended: boolean;
    }[]>;
    private readonly logger;
    handleSubscriptionExpiry(): Promise<void>;
    handleDailyStreakCheck(): Promise<void>;
    private sendSmsViaAfromessage;
    toggleCheckIn(memberId: string): Promise<{
        memberId: string;
        isCheckedIn: boolean;
    }>;
    getGymAttendanceLogs(gymId: string): Promise<{
        id: string;
        member: string;
        method: string;
        status: string;
        time: string;
    }[]>;
    getGymMembersWithCheckIn(gymId: string): Promise<{
        id: string;
        name: string;
        phone: string;
        plan: string;
        status: string;
        isCheckedIn: boolean;
        lastCheckIn: string;
    }[]>;
    private updateUserStreak;
}
