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
        stock: number;
        rating: number;
        soldCount: number;
        imageUrls: string[];
        isB2BOnly: boolean;
    }[]>;
    getProductById(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        stock: number;
        rating: number;
        soldCount: number;
        imageUrls: string[];
        isB2BOnly: boolean;
    }>;
    createProduct(data: {
        title: string;
        description?: string;
        price: number;
        stock?: number;
        category?: string;
        imageUrls?: string[];
        isB2BOnly?: boolean;
        rating?: number;
        soldCount?: number;
    }): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        stock: number;
        rating: number;
        soldCount: number;
        imageUrls: string[];
        isB2BOnly: boolean;
    }>;
    updateProduct(id: string, data: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        stock: number;
        rating: number;
        soldCount: number;
        imageUrls: string[];
        isB2BOnly: boolean;
    }>;
    deleteProduct(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        description: string | null;
        category: string;
        price: number;
        title: string;
        stock: number;
        rating: number;
        soldCount: number;
        imageUrls: string[];
        isB2BOnly: boolean;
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
                    stock: number;
                    rating: number;
                    soldCount: number;
                    imageUrls: string[];
                    isB2BOnly: boolean;
                };
            } & {
                id: string;
                quantity: number;
                orderId: string;
                productId: string;
                priceAtPurchase: number;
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
        order: null;
        checkout_url: null;
        tx_ref: null;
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
                stock: number;
                rating: number;
                soldCount: number;
                imageUrls: string[];
                isB2BOnly: boolean;
            };
        } & {
            id: string;
            quantity: number;
            orderId: string;
            productId: string;
            priceAtPurchase: number;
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
