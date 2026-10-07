import { FinanceService } from './finance.service';
export declare class FinanceController {
    private readonly financeService;
    constructor(financeService: FinanceService);
    getDashboard(): Promise<{
        incomeData: {
            m: any;
            gymSubs: any;
            marketplace: any;
            foodDelivery: any;
            hardware: number;
        }[];
        monthlyPL: {
            m: any;
            income: any;
            outcome: any;
        }[];
        outcomes: {
            id: string;
            createdAt: Date;
            description: string;
            amount: number;
            category: string;
            recurring: boolean;
        }[];
        currentMonthLabel: string;
    }>;
    getInvoices(): Promise<{
        invoices: any[];
        metrics: {
            processedToday: any;
            pendingRefunds: number;
            activeDisputes: number;
            generated: number;
        };
    }>;
    addExpense(data: {
        category: string;
        description: string;
        amount: number;
        recurring: boolean;
    }): Promise<{
        id: string;
        createdAt: Date;
        description: string;
        amount: number;
        category: string;
        recurring: boolean;
    }>;
    deleteExpense(id: string): Promise<{
        id: string;
        createdAt: Date;
        description: string;
        amount: number;
        category: string;
        recurring: boolean;
    }>;
}
