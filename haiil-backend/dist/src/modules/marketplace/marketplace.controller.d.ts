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
        stock: number;
        rating: number;
        soldCount: number;
        imageUrls: string[];
        isB2BOnly: boolean;
    }[]>;
    getProduct(id: string): Promise<{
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
    createProduct(data: any): Promise<{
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
}
