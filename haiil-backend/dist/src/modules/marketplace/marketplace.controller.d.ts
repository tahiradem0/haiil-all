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
    getProduct(id: string): Promise<{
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
    createProduct(data: any): Promise<{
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
    checkout(data: any): Promise<{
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
}
