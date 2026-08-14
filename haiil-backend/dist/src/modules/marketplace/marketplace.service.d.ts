import { PrismaService } from '../../prisma.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
export declare class MarketplaceService {
    private readonly prisma;
    private readonly eventEmitter;
    constructor(prisma: PrismaService, eventEmitter: EventEmitter2);
    getAllProducts(filters?: {
        category?: string;
        isB2BOnly?: boolean;
    }): Promise<{
        id: string;
        title: string;
        description: string | null;
        price: number;
        stock: number;
        category: string;
        imageUrls: string[];
        isB2BOnly: boolean;
        createdAt: Date;
        updatedAt: Date;
    }[]>;
    getProductById(id: string): Promise<{
        id: string;
        title: string;
        description: string | null;
        price: number;
        stock: number;
        category: string;
        imageUrls: string[];
        isB2BOnly: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
    createProduct(data: {
        title: string;
        description?: string;
        price: number;
        stock?: number;
        category?: string;
        imageUrls?: string[];
        isB2BOnly?: boolean;
    }): Promise<{
        id: string;
        title: string;
        description: string | null;
        price: number;
        stock: number;
        category: string;
        imageUrls: string[];
        isB2BOnly: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
    updateProduct(id: string, data: any): Promise<{
        id: string;
        title: string;
        description: string | null;
        price: number;
        stock: number;
        category: string;
        imageUrls: string[];
        isB2BOnly: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
    deleteProduct(id: string): Promise<{
        id: string;
        title: string;
        description: string | null;
        price: number;
        stock: number;
        category: string;
        imageUrls: string[];
        isB2BOnly: boolean;
        createdAt: Date;
        updatedAt: Date;
    }>;
    createOrder(data: {
        buyerType: string;
        buyerId: string;
        items: {
            productId: string;
            quantity: number;
        }[];
        shippingAddress?: string;
        contactPhone?: string;
        referralCode?: string;
    }): Promise<{
        order: {
            items: ({
                product: {
                    id: string;
                    title: string;
                    description: string | null;
                    price: number;
                    stock: number;
                    category: string;
                    imageUrls: string[];
                    isB2BOnly: boolean;
                    createdAt: Date;
                    updatedAt: Date;
                };
            } & {
                id: string;
                quantity: number;
                priceAtPurchase: number;
                productId: string;
                orderId: string;
            })[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            buyerType: string;
            buyerId: string;
            totalAmount: number;
            status: string;
            shippingAddress: string | null;
            contactPhone: string | null;
            referralCode: string | null;
        };
        checkout_url: any;
        tx_ref: string;
        error?: undefined;
    } | {
        order: {
            items: ({
                product: {
                    id: string;
                    title: string;
                    description: string | null;
                    price: number;
                    stock: number;
                    category: string;
                    imageUrls: string[];
                    isB2BOnly: boolean;
                    createdAt: Date;
                    updatedAt: Date;
                };
            } & {
                id: string;
                quantity: number;
                priceAtPurchase: number;
                productId: string;
                orderId: string;
            })[];
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            buyerType: string;
            buyerId: string;
            totalAmount: number;
            status: string;
            shippingAddress: string | null;
            contactPhone: string | null;
            referralCode: string | null;
        };
        checkout_url: null;
        tx_ref: string;
        error: string;
    }>;
    verifyChapaPayment(txRef: string): Promise<{
        success: boolean;
        orderId: string;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
        orderId?: undefined;
    }>;
    getOrders(filters?: {
        buyerId?: string;
    }): Promise<({
        items: ({
            product: {
                id: string;
                title: string;
                description: string | null;
                price: number;
                stock: number;
                category: string;
                imageUrls: string[];
                isB2BOnly: boolean;
                createdAt: Date;
                updatedAt: Date;
            };
        } & {
            id: string;
            quantity: number;
            priceAtPurchase: number;
            productId: string;
            orderId: string;
        })[];
    } & {
        id: string;
        createdAt: Date;
        updatedAt: Date;
        buyerType: string;
        buyerId: string;
        totalAmount: number;
        status: string;
        shippingAddress: string | null;
        contactPhone: string | null;
        referralCode: string | null;
    })[]>;
    updateOrderStatus(id: string, status: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        buyerType: string;
        buyerId: string;
        totalAmount: number;
        status: string;
        shippingAddress: string | null;
        contactPhone: string | null;
        referralCode: string | null;
    }>;
    getAnalytics(): Promise<{
        gmvTrend: {
            day: string;
            gmv: number;
        }[];
        categoryPie: {
            name: string;
            value: number;
            color: string;
        }[];
        kpis: {
            totalMonthlyGMV: number;
            growth: number;
            platformCommission: number;
        };
    }>;
}
