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
exports.GamificationController = void 0;
const common_1 = require("@nestjs/common");
const gamification_service_1 = require("./gamification.service");
let GamificationController = class GamificationController {
    gamificationService;
    constructor(gamificationService) {
        this.gamificationService = gamificationService;
    }
    getRules() {
        return this.gamificationService.getRules();
    }
    createRule(title, targetDays, reward, gymId) {
        return this.gamificationService.createRule(title, targetDays, reward, gymId || undefined);
    }
    updateRule(id, updates) {
        return this.gamificationService.updateRule(id, updates);
    }
    deleteRule(id) {
        return this.gamificationService.deleteRule(id);
    }
    getLogs() {
        return this.gamificationService.getRewardLogs();
    }
    toggleDeliveryStatus(id, isDelivered) {
        return this.gamificationService.toggleDeliveryStatus(id, isDelivered);
    }
    getNextReward(userId) {
        return this.gamificationService.getNextRewardForUser(userId);
    }
};
exports.GamificationController = GamificationController;
__decorate([
    (0, common_1.Get)('rules'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GamificationController.prototype, "getRules", null);
__decorate([
    (0, common_1.Post)('rules'),
    __param(0, (0, common_1.Body)('title')),
    __param(1, (0, common_1.Body)('targetDays')),
    __param(2, (0, common_1.Body)('reward')),
    __param(3, (0, common_1.Body)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number, String, String]),
    __metadata("design:returntype", void 0)
], GamificationController.prototype, "createRule", null);
__decorate([
    (0, common_1.Put)('rules/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GamificationController.prototype, "updateRule", null);
__decorate([
    (0, common_1.Delete)('rules/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GamificationController.prototype, "deleteRule", null);
__decorate([
    (0, common_1.Get)('logs'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], GamificationController.prototype, "getLogs", null);
__decorate([
    (0, common_1.Put)('logs/:id/delivery'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('isDelivered')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Boolean]),
    __metadata("design:returntype", void 0)
], GamificationController.prototype, "toggleDeliveryStatus", null);
__decorate([
    (0, common_1.Get)('next-reward/:userId'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GamificationController.prototype, "getNextReward", null);
exports.GamificationController = GamificationController = __decorate([
    (0, common_1.Controller)('admin/gamification'),
    __metadata("design:paramtypes", [gamification_service_1.GamificationService])
], GamificationController);
//# sourceMappingURL=gamification.controller.js.map