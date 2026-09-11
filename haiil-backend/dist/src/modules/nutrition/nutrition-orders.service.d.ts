import { PrismaService } from '../../prisma.service';
export declare class NutritionOrdersService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    createOrder(data: any): Promise<{
        order: {
            items: {
                id: string;
                foodName: string;
                quantity: number;
                calories: number;
                protein: number | null;
                carbs: number | null;
                fat: number | null;
                emoji: string | null;
                price: number;
                orderId: string;
            }[];
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string | null;
            gymName: string | null;
            paidAt: Date | null;
            contact: string;
            totalAmount: number;
            deliveryType: string;
            deliveryAddress: string | null;
            paymentMethod: string;
            contactPhone: string | null;
            deliveryFee: number;
            txRef: string | null;
        };
        checkout_url: any;
        tx_ref: string;
    } | {
        order: {
            items: {
                id: string;
                foodName: string;
                quantity: number;
                calories: number;
                protein: number | null;
                carbs: number | null;
                fat: number | null;
                emoji: string | null;
                price: number;
                orderId: string;
            }[];
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string | null;
            gymName: string | null;
            paidAt: Date | null;
            contact: string;
            totalAmount: number;
            deliveryType: string;
            deliveryAddress: string | null;
            paymentMethod: string;
            contactPhone: string | null;
            deliveryFee: number;
            txRef: string | null;
        };
        checkout_url: null;
        tx_ref: null;
    }>;
    initializeChapaPayment(orderId: string, returnUrl?: string): Promise<{
        order: {
            items: {
                id: string;
                foodName: string;
                quantity: number;
                calories: number;
                protein: number | null;
                carbs: number | null;
                fat: number | null;
                emoji: string | null;
                price: number;
                orderId: string;
            }[];
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string | null;
            gymName: string | null;
            paidAt: Date | null;
            contact: string;
            totalAmount: number;
            deliveryType: string;
            deliveryAddress: string | null;
            paymentMethod: string;
            contactPhone: string | null;
            deliveryFee: number;
            txRef: string | null;
        };
        checkout_url: any;
        tx_ref: string;
    }>;
    verifyChapaPayment(txRef: string): Promise<{
        status: string;
        orderId?: undefined;
    } | {
        status: string;
        orderId: string;
    }>;
    handleChapaReturn(txRef: string, orderId: string, appReturnUrl?: string): Promise<string>;
    getAllOrders(): Promise<({
        items: {
            id: string;
            foodName: string;
            quantity: number;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            emoji: string | null;
            price: number;
            orderId: string;
        }[];
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
        gymName: string | null;
        paidAt: Date | null;
        contact: string;
        totalAmount: number;
        deliveryType: string;
        deliveryAddress: string | null;
        paymentMethod: string;
        contactPhone: string | null;
        deliveryFee: number;
        txRef: string | null;
    })[]>;
    getOrdersByContact(contact: string): Promise<({
        items: {
            id: string;
            foodName: string;
            quantity: number;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            emoji: string | null;
            price: number;
            orderId: string;
        }[];
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
        gymName: string | null;
        paidAt: Date | null;
        contact: string;
        totalAmount: number;
        deliveryType: string;
        deliveryAddress: string | null;
        paymentMethod: string;
        contactPhone: string | null;
        deliveryFee: number;
        txRef: string | null;
    })[]>;
    getActiveDelivery(contact: string): Promise<({
        items: {
            id: string;
            foodName: string;
            quantity: number;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            emoji: string | null;
            price: number;
            orderId: string;
        }[];
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
        gymName: string | null;
        paidAt: Date | null;
        contact: string;
        totalAmount: number;
        deliveryType: string;
        deliveryAddress: string | null;
        paymentMethod: string;
        contactPhone: string | null;
        deliveryFee: number;
        txRef: string | null;
    }) | null>;
    updateOrderStatus(id: string, status: string): Promise<{
        items: {
            id: string;
            foodName: string;
            quantity: number;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            emoji: string | null;
            price: number;
            orderId: string;
        }[];
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
        gymName: string | null;
        paidAt: Date | null;
        contact: string;
        totalAmount: number;
        deliveryType: string;
        deliveryAddress: string | null;
        paymentMethod: string;
        contactPhone: string | null;
        deliveryFee: number;
        txRef: string | null;
    }>;
}
