import { MarketplaceService } from './marketplace.service';
export declare class MarketplaceController {
    private readonly marketplaceService;
    constructor(marketplaceService: MarketplaceService);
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
    getProducts(category?: string, isB2BOnly?: string): Promise<{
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
    getProduct(id: string): Promise<{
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
    createProduct(data: any): Promise<{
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
    checkout(data: any): Promise<{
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
    verifyPayment(txRef: string): Promise<{
        success: boolean;
        orderId: string;
        message?: undefined;
    } | {
        success: boolean;
        message: string;
        orderId?: undefined;
    }>;
    getOrders(buyerId?: string): Promise<({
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
}
