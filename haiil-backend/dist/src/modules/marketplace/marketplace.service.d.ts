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
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        stock: number;
        imageUrls: string[];
    }[]>;
    getProductById(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        stock: number;
        imageUrls: string[];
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
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        stock: number;
        imageUrls: string[];
    }>;
    updateProduct(id: string, data: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        stock: number;
        imageUrls: string[];
    }>;
    deleteProduct(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        stock: number;
        imageUrls: string[];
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
                    createdAt: Date;
                    updatedAt: Date;
                    description: string | null;
                    category: string;
                    price: number;
                    title: string;
                    isB2BOnly: boolean;
                    stock: number;
                    imageUrls: string[];
                };
            } & {
                id: string;
                quantity: number;
                orderId: string;
                priceAtPurchase: number;
                productId: string;
            })[];
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            referralCode: string | null;
            totalAmount: number;
            contactPhone: string | null;
            buyerType: string;
            buyerId: string;
            shippingAddress: string | null;
        };
        checkout_url: any;
        tx_ref: string;
        error?: undefined;
    } | {
        order: {
            items: ({
                product: {
                    id: string;
                    createdAt: Date;
                    updatedAt: Date;
                    description: string | null;
                    category: string;
                    price: number;
                    title: string;
                    isB2BOnly: boolean;
                    stock: number;
                    imageUrls: string[];
                };
            } & {
                id: string;
                quantity: number;
                orderId: string;
                priceAtPurchase: number;
                productId: string;
            })[];
        } & {
            id: string;
            status: string;
            createdAt: Date;
            updatedAt: Date;
            referralCode: string | null;
            totalAmount: number;
            contactPhone: string | null;
            buyerType: string;
            buyerId: string;
            shippingAddress: string | null;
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
                createdAt: Date;
                updatedAt: Date;
                description: string | null;
                category: string;
                price: number;
                title: string;
                isB2BOnly: boolean;
                stock: number;
                imageUrls: string[];
            };
        } & {
            id: string;
            quantity: number;
            orderId: string;
            priceAtPurchase: number;
            productId: string;
        })[];
    } & {
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        referralCode: string | null;
        totalAmount: number;
        contactPhone: string | null;
        buyerType: string;
        buyerId: string;
        shippingAddress: string | null;
    })[]>;
    updateOrderStatus(id: string, status: string): Promise<{
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        referralCode: string | null;
        totalAmount: number;
        contactPhone: string | null;
        buyerType: string;
        buyerId: string;
        shippingAddress: string | null;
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
