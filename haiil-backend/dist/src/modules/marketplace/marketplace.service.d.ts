import { PrismaService } from '../../prisma.service';
export declare class MarketplaceService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    getAllProducts(filters?: {
        category?: string;
        isB2BOnly?: boolean;
    }): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        description: string | null;
        stock: number;
        imageUrls: string[];
    }[]>;
    getProductById(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        description: string | null;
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
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        description: string | null;
        stock: number;
        imageUrls: string[];
    }>;
    updateProduct(id: string, data: any): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        description: string | null;
        stock: number;
        imageUrls: string[];
    }>;
    deleteProduct(id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        category: string;
        price: number;
        title: string;
        isB2BOnly: boolean;
        description: string | null;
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
    }): Promise<{
        order: {
            items: ({
                product: {
                    id: string;
                    createdAt: Date;
                    updatedAt: Date;
                    category: string;
                    price: number;
                    title: string;
                    isB2BOnly: boolean;
                    description: string | null;
                    stock: number;
                    imageUrls: string[];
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
            status: string;
            createdAt: Date;
            updatedAt: Date;
            buyerType: string;
            buyerId: string;
            totalAmount: number;
            shippingAddress: string | null;
            contactPhone: string | null;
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
                    category: string;
                    price: number;
                    title: string;
                    isB2BOnly: boolean;
                    description: string | null;
                    stock: number;
                    imageUrls: string[];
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
            status: string;
            createdAt: Date;
            updatedAt: Date;
            buyerType: string;
            buyerId: string;
            totalAmount: number;
            shippingAddress: string | null;
            contactPhone: string | null;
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
                category: string;
                price: number;
                title: string;
                isB2BOnly: boolean;
                description: string | null;
                stock: number;
                imageUrls: string[];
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
        status: string;
        createdAt: Date;
        updatedAt: Date;
        buyerType: string;
        buyerId: string;
        totalAmount: number;
        shippingAddress: string | null;
        contactPhone: string | null;
    })[]>;
    updateOrderStatus(id: string, status: string): Promise<{
        id: string;
        status: string;
        createdAt: Date;
        updatedAt: Date;
        buyerType: string;
        buyerId: string;
        totalAmount: number;
        shippingAddress: string | null;
        contactPhone: string | null;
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
