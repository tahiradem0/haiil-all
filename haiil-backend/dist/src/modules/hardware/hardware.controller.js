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
exports.HardwareController = void 0;
const common_1 = require("@nestjs/common");
const hardware_service_1 = require("./hardware.service");
let HardwareController = class HardwareController {
    hardwareService;
    constructor(hardwareService) {
        this.hardwareService = hardwareService;
    }
    async getActiveUsers(gymId) {
        if (!gymId)
            return [];
        return this.hardwareService.getActiveUsers(gymId);
    }
    async logCheckIn(body) {
        return this.hardwareService.logCheckIn(body.gymId, body.userId);
    }
    getDoorStatus(gymId) {
        if (!gymId)
            return { status: 'LOCKED' };
        return this.hardwareService.getDoorStatus(gymId);
    }
    triggerUnlock(body) {
        return this.hardwareService.triggerUnlock(body.gymId);
    }
};
exports.HardwareController = HardwareController;
__decorate([
    (0, common_1.Get)('active-users'),
    __param(0, (0, common_1.Query)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], HardwareController.prototype, "getActiveUsers", null);
__decorate([
    (0, common_1.Post)('door/qr-check-in'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], HardwareController.prototype, "logCheckIn", null);
__decorate([
    (0, common_1.Get)('door-status'),
    __param(0, (0, common_1.Query)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "getDoorStatus", null);
__decorate([
    (0, common_1.Post)('trigger-unlock'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], HardwareController.prototype, "triggerUnlock", null);
exports.HardwareController = HardwareController = __decorate([
    (0, common_1.Controller)('hardware'),
    __metadata("design:paramtypes", [hardware_service_1.HardwareService])
], HardwareController);
//# sourceMappingURL=hardware.controller.js.map