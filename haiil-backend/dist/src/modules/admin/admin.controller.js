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
exports.AdminController = void 0;
const common_1 = require("@nestjs/common");
const admin_service_1 = require("./admin.service");
let AdminController = class AdminController {
    adminService;
    constructor(adminService) {
        this.adminService = adminService;
    }
    superLogin(body) {
        const email = process.env.SUPERADMIN_EMAIL;
        const pass = process.env.SUPERADMIN_PASSWORD;
        if (!email || !pass) {
            throw new common_1.UnauthorizedException('Super admin credentials not configured on the server.');
        }
        if (body.email === email && body.password === pass) {
            return { access_token: 'super_admin_token_mock', success: true };
        }
        throw new common_1.UnauthorizedException('Invalid credentials');
    }
    getGymOsStats() {
        return this.adminService.getGymOsStats();
    }
    getSystemSetting(key) {
        return this.adminService.getSystemSetting(key);
    }
    updateSystemSetting(key, value) {
        return this.adminService.updateSystemSetting(key, value);
    }
    getAllGyms() {
        return this.adminService.getAllGyms();
    }
    rateGym(gymId, rating) {
        return this.adminService.rateGym(gymId, rating);
    }
    getDashboardStats() {
        return this.adminService.getDashboardStats();
    }
    getUsersAppStats() {
        return this.adminService.getUsersAppStats();
    }
    getUserEcosystemProfile(userId) {
        return this.adminService.getUserEcosystemProfile(userId);
    }
    getGymEquipment(gymId) {
        return this.adminService.getGymEquipment(gymId);
    }
    addGymEquipment(gymId, body) {
        return this.adminService.addGymEquipment(gymId, body);
    }
    updateEquipmentStatus(id, body) {
        return this.adminService.updateEquipmentStatus(id, body);
    }
    deleteEquipment(id) {
        return this.adminService.deleteEquipment(id);
    }
    getSystemEquipment() {
        return this.adminService.getSystemEquipment();
    }
    addSystemEquipment(body) {
        return this.adminService.addSystemEquipment(body);
    }
    deleteSystemEquipment(id) {
        return this.adminService.deleteSystemEquipment(id);
    }
    getEquipmentRequestsByGym(gymId) {
        return this.adminService.getEquipmentRequestsByGym(gymId);
    }
    getAllEquipmentRequests() {
        return this.adminService.getAllEquipmentRequests();
    }
    createEquipmentRequest(gymId, body) {
        return this.adminService.createEquipmentRequest(gymId, body);
    }
    updateEquipmentRequestStatus(id, status) {
        return this.adminService.updateEquipmentRequestStatus(id, status);
    }
    deleteGym(id) {
        return this.adminService.deleteGym(id);
    }
};
exports.AdminController = AdminController;
__decorate([
    (0, common_1.Post)('super-login'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "superLogin", null);
__decorate([
    (0, common_1.Get)('gym-os-stats'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getGymOsStats", null);
__decorate([
    (0, common_1.Get)('settings/:key'),
    __param(0, (0, common_1.Param)('key')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getSystemSetting", null);
__decorate([
    (0, common_1.Put)('settings/:key'),
    __param(0, (0, common_1.Param)('key')),
    __param(1, (0, common_1.Body)('value')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateSystemSetting", null);
__decorate([
    (0, common_1.Get)('gyms'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getAllGyms", null);
__decorate([
    (0, common_1.Put)('gym/:gymId/rate'),
    __param(0, (0, common_1.Param)('gymId')),
    __param(1, (0, common_1.Body)('rating')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "rateGym", null);
__decorate([
    (0, common_1.Get)('dashboard'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getDashboardStats", null);
__decorate([
    (0, common_1.Get)('users-app-stats'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getUsersAppStats", null);
__decorate([
    (0, common_1.Get)('users/:userId/ecosystem-profile'),
    __param(0, (0, common_1.Param)('userId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getUserEcosystemProfile", null);
__decorate([
    (0, common_1.Get)('gym/:gymId/equipment'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getGymEquipment", null);
__decorate([
    (0, common_1.Post)('gym/:gymId/equipment'),
    __param(0, (0, common_1.Param)('gymId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "addGymEquipment", null);
__decorate([
    (0, common_1.Put)('equipment/:id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateEquipmentStatus", null);
__decorate([
    (0, common_1.Delete)('equipment/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "deleteEquipment", null);
__decorate([
    (0, common_1.Get)('system-equipment'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getSystemEquipment", null);
__decorate([
    (0, common_1.Post)('system-equipment'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "addSystemEquipment", null);
__decorate([
    (0, common_1.Delete)('system-equipment/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "deleteSystemEquipment", null);
__decorate([
    (0, common_1.Get)('gym/:gymId/equipment-requests'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getEquipmentRequestsByGym", null);
__decorate([
    (0, common_1.Get)('equipment-requests'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "getAllEquipmentRequests", null);
__decorate([
    (0, common_1.Post)('gym/:gymId/equipment-requests'),
    __param(0, (0, common_1.Param)('gymId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "createEquipmentRequest", null);
__decorate([
    (0, common_1.Put)('equipment-requests/:id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "updateEquipmentRequestStatus", null);
__decorate([
    (0, common_1.Delete)('gym/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], AdminController.prototype, "deleteGym", null);
exports.AdminController = AdminController = __decorate([
    (0, common_1.Controller)('admin'),
    __metadata("design:paramtypes", [admin_service_1.AdminService])
], AdminController);
//# sourceMappingURL=admin.controller.js.map