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
exports.NutritionOrdersController = void 0;
const common_1 = require("@nestjs/common");
const nutrition_orders_service_1 = require("./nutrition-orders.service");
let NutritionOrdersController = class NutritionOrdersController {
    ordersService;
    constructor(ordersService) {
        this.ordersService = ordersService;
    }
    async createOrder(data) {
        return this.ordersService.createOrder(data);
    }
    async initializeChapaPayment(id, returnUrl) {
        return this.ordersService.initializeChapaPayment(id, returnUrl);
    }
    async chapaWebhook(data) {
        if (data && data.tx_ref) {
            await this.ordersService.verifyChapaPayment(data.tx_ref);
        }
        return { status: 'ok' };
    }
    async handleChapaReturn(txRef, orderId, ampOrderId, appReturnUrl) {
        return this.ordersService.handleChapaReturn(txRef, orderId || ampOrderId, appReturnUrl);
    }
    async verifyChapaPayment(txRef) {
        return this.ordersService.verifyChapaPayment(txRef);
    }
    async getMyOrders(contact) {
        return this.ordersService.getOrdersByContact(contact);
    }
    async getActiveDelivery(contact) {
        return this.ordersService.getActiveDelivery(contact);
    }
    async getAllOrders() {
        return this.ordersService.getAllOrders();
    }
    async updateOrderStatus(id, status) {
        return this.ordersService.updateOrderStatus(id, status);
    }
};
exports.NutritionOrdersController = NutritionOrdersController;
__decorate([
    (0, common_1.Post)(),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "createOrder", null);
__decorate([
    (0, common_1.Post)(':id/pay-chapa'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('returnUrl')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "initializeChapaPayment", null);
__decorate([
    (0, common_1.Post)('chapa-webhook'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "chapaWebhook", null);
__decorate([
    (0, common_1.Get)('chapa-return'),
    (0, common_1.Header)('Content-Type', 'text/html'),
    __param(0, (0, common_1.Query)('tx_ref')),
    __param(1, (0, common_1.Query)('order_id')),
    __param(2, (0, common_1.Query)('amp;order_id')),
    __param(3, (0, common_1.Query)('app_return_url')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "handleChapaReturn", null);
__decorate([
    (0, common_1.Get)('chapa-verify/:txRef'),
    __param(0, (0, common_1.Param)('txRef')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "verifyChapaPayment", null);
__decorate([
    (0, common_1.Get)('mine/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "getMyOrders", null);
__decorate([
    (0, common_1.Get)('active/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "getActiveDelivery", null);
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "getAllOrders", null);
__decorate([
    (0, common_1.Put)(':id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], NutritionOrdersController.prototype, "updateOrderStatus", null);
exports.NutritionOrdersController = NutritionOrdersController = __decorate([
    (0, common_1.Controller)('nutrition/orders'),
    __metadata("design:paramtypes", [nutrition_orders_service_1.NutritionOrdersService])
], NutritionOrdersController);
//# sourceMappingURL=nutrition-orders.controller.js.map