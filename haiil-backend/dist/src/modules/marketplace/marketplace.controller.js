"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.MarketplaceController = void 0;
const common_1 = require("@nestjs/common");
const marketplace_service_1 = require("./marketplace.service");
let MarketplaceController = class MarketplaceController {
    marketplaceService;
    constructor(marketplaceService) {
        this.marketplaceService = marketplaceService;
    }
    async getAnalytics() {
        return this.marketplaceService.getAnalytics();
    }
    async getProducts(category, isB2BOnly) {
        const isB2B = isB2BOnly ? isB2BOnly === 'true' : undefined;
        return this.marketplaceService.getAllProducts({ category, isB2BOnly: isB2B });
    }
    async getProduct(id) {
        return this.marketplaceService.getProductById(id);
    }
    async createProduct(data) {
        return this.marketplaceService.createProduct(data);
    }
    async updateProduct(id, data) {
        return this.marketplaceService.updateProduct(id, data);
    }
    async deleteProduct(id) {
        return this.marketplaceService.deleteProduct(id);
    }
    async checkout(data) {
        return this.marketplaceService.createOrder(data);
    }
    async verifyPayment(txRef) {
        return this.marketplaceService.verifyChapaPayment(txRef);
    }
    async getOrders(buyerId) {
        return this.marketplaceService.getOrders({ buyerId });
    }
    async updateOrderStatus(id, status) {
        return this.marketplaceService.updateOrderStatus(id, status);
    }
};
exports.MarketplaceController = MarketplaceController;
__decorate([
    (0, common_1.Get)('admin/analytics'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "getAnalytics", null);
__decorate([
    (0, common_1.Get)('products'),
    __param(0, (0, common_1.Query)('category')),
    __param(1, (0, common_1.Query)('isB2BOnly')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "getProducts", null);
__decorate([
    (0, common_1.Get)('products/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "getProduct", null);
__decorate([
    (0, common_1.Post)('admin/products'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "createProduct", null);
__decorate([
    (0, common_1.Put)('admin/products/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "updateProduct", null);
__decorate([
    (0, common_1.Delete)('admin/products/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "deleteProduct", null);
__decorate([
    (0, common_1.Post)('checkout'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "checkout", null);
__decorate([
    (0, common_1.Get)('checkout/verify/:txRef'),
    __param(0, (0, common_1.Param)('txRef')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "verifyPayment", null);
__decorate([
    (0, common_1.Get)('orders'),
    __param(0, (0, common_1.Query)('buyerId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "getOrders", null);
__decorate([
    (0, common_1.Put)('admin/orders/:id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MarketplaceController.prototype, "updateOrderStatus", null);
exports.MarketplaceController = MarketplaceController = __decorate([
    (0, common_1.Controller)('market'),
    __metadata("design:paramtypes", [marketplace_service_1.MarketplaceService])
], MarketplaceController);
//# sourceMappingURL=marketplace.controller.js.map