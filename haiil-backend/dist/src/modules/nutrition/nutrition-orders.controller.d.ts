import { NutritionOrdersService } from './nutrition-orders.service';
export declare class NutritionOrdersController {
    private readonly ordersService;
    constructor(ordersService: NutritionOrdersService);
    createOrder(data: any): Promise<{
        order: {
            items: {
                id: string;
                foodName: string;
                emoji: string | null;
                calories: number;
                protein: number | null;
                carbs: number | null;
                fat: number | null;
                price: number;
                quantity: number;
                orderId: string;
            }[];
        } & {
            id: string;
            contact: string;
            totalAmount: number;
            deliveryFee: number;
            deliveryType: string;
            deliveryAddress: string | null;
            gymName: string | null;
            status: string;
            paymentMethod: string;
            txRef: string | null;
            paidAt: Date | null;
            contactPhone: string | null;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string | null;
        };
        checkout_url: any;
        tx_ref: string;
    } | {
        order: {
            items: {
                id: string;
                foodName: string;
                emoji: string | null;
                calories: number;
                protein: number | null;
                carbs: number | null;
                fat: number | null;
                price: number;
                quantity: number;
                orderId: string;
            }[];
        } & {
            id: string;
            contact: string;
            totalAmount: number;
            deliveryFee: number;
            deliveryType: string;
            deliveryAddress: string | null;
            gymName: string | null;
            status: string;
            paymentMethod: string;
            txRef: string | null;
            paidAt: Date | null;
            contactPhone: string | null;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string | null;
        };
        checkout_url: null;
        tx_ref: null;
    }>;
    initializeChapaPayment(id: string, returnUrl?: string): Promise<{
        order: {
            items: {
                id: string;
                foodName: string;
                emoji: string | null;
                calories: number;
                protein: number | null;
                carbs: number | null;
                fat: number | null;
                price: number;
                quantity: number;
                orderId: string;
            }[];
        } & {
            id: string;
            contact: string;
            totalAmount: number;
            deliveryFee: number;
            deliveryType: string;
            deliveryAddress: string | null;
            gymName: string | null;
            status: string;
            paymentMethod: string;
            txRef: string | null;
            paidAt: Date | null;
            contactPhone: string | null;
            createdAt: Date;
            updatedAt: Date;
            appUserId: string | null;
        };
        checkout_url: any;
        tx_ref: string;
    }>;
    chapaWebhook(data: any): Promise<{
        status: string;
    }>;
    handleChapaReturn(txRef: string, orderId: string, ampOrderId: string, appReturnUrl: string): Promise<string>;
    verifyChapaPayment(txRef: string): Promise<{
        status: string;
        orderId?: undefined;
    } | {
        status: string;
        orderId: string;
    }>;
    getMyOrders(contact: string): Promise<({
        items: {
            id: string;
            foodName: string;
            emoji: string | null;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            price: number;
            quantity: number;
            orderId: string;
        }[];
    } & {
        id: string;
        contact: string;
        totalAmount: number;
        deliveryFee: number;
        deliveryType: string;
        deliveryAddress: string | null;
        gymName: string | null;
        status: string;
        paymentMethod: string;
        txRef: string | null;
        paidAt: Date | null;
        contactPhone: string | null;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
    })[]>;
    getActiveDelivery(contact: string): Promise<({
        items: {
            id: string;
            foodName: string;
            emoji: string | null;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            price: number;
            quantity: number;
            orderId: string;
        }[];
    } & {
        id: string;
        contact: string;
        totalAmount: number;
        deliveryFee: number;
        deliveryType: string;
        deliveryAddress: string | null;
        gymName: string | null;
        status: string;
        paymentMethod: string;
        txRef: string | null;
        paidAt: Date | null;
        contactPhone: string | null;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
    }) | null>;
    getAllOrders(): Promise<({
        items: {
            id: string;
            foodName: string;
            emoji: string | null;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            price: number;
            quantity: number;
            orderId: string;
        }[];
    } & {
        id: string;
        contact: string;
        totalAmount: number;
        deliveryFee: number;
        deliveryType: string;
        deliveryAddress: string | null;
        gymName: string | null;
        status: string;
        paymentMethod: string;
        txRef: string | null;
        paidAt: Date | null;
        contactPhone: string | null;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
    })[]>;
    updateOrderStatus(id: string, status: string): Promise<{
        items: {
            id: string;
            foodName: string;
            emoji: string | null;
            calories: number;
            protein: number | null;
            carbs: number | null;
            fat: number | null;
            price: number;
            quantity: number;
            orderId: string;
        }[];
    } & {
        id: string;
        contact: string;
        totalAmount: number;
        deliveryFee: number;
        deliveryType: string;
        deliveryAddress: string | null;
        gymName: string | null;
        status: string;
        paymentMethod: string;
        txRef: string | null;
        paidAt: Date | null;
        contactPhone: string | null;
        createdAt: Date;
        updatedAt: Date;
        appUserId: string | null;
    }>;
}
