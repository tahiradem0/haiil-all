"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AdminAffiliatesController = exports.AffiliatesController = void 0;
const common_1 = require("@nestjs/common");
const platform_express_1 = require("@nestjs/platform-express");
const cloudinary_1 = require("cloudinary");
const affiliates_service_1 = require("./affiliates.service");
const stream = __importStar(require("stream"));
let AffiliatesController = class AffiliatesController {
    affiliatesService;
    constructor(affiliatesService) {
        this.affiliatesService = affiliatesService;
    }
    async register(appUserId) {
        return this.affiliatesService.registerAffiliate(appUserId);
    }
    async getRules() {
        return this.affiliatesService.getCommissionRules();
    }
    async getMaterials() {
        return this.affiliatesService.getAllMaterials();
    }
    async getMyDetails(appUserId) {
        return this.affiliatesService.getAffiliateDetails(appUserId);
    }
    async requestWithdrawal(appUserId, body) {
        return this.affiliatesService.requestWithdrawal(appUserId, body);
    }
};
exports.AffiliatesController = AffiliatesController;
__decorate([
    (0, common_1.Post)('register'),
    __param(0, (0, common_1.Body)('appUserId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AffiliatesController.prototype, "register", null);
__decorate([
    (0, common_1.Get)('rules'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AffiliatesController.prototype, "getRules", null);
__decorate([
    (0, common_1.Get)('materials'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AffiliatesController.prototype, "getMaterials", null);
__decorate([
    (0, common_1.Get)('me/:appUserId'),
    __param(0, (0, common_1.Param)('appUserId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AffiliatesController.prototype, "getMyDetails", null);
__decorate([
    (0, common_1.Post)('withdraw/:appUserId'),
    __param(0, (0, common_1.Param)('appUserId')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AffiliatesController.prototype, "requestWithdrawal", null);
exports.AffiliatesController = AffiliatesController = __decorate([
    (0, common_1.Controller)('affiliates'),
    __metadata("design:paramtypes", [affiliates_service_1.AffiliatesService])
], AffiliatesController);
let AdminAffiliatesController = class AdminAffiliatesController {
    affiliatesService;
    constructor(affiliatesService) {
        this.affiliatesService = affiliatesService;
    }
    async getAllAffiliates() {
        return this.affiliatesService.getAllAffiliates();
    }
    async updateStatus(id, status) {
        return this.affiliatesService.updateAffiliateStatus(id, status);
    }
    async getRules() {
        return this.affiliatesService.getCommissionRules();
    }
    async createRule(body) {
        return this.affiliatesService.createCommissionRule(body);
    }
    async updateRule(id, body) {
        return this.affiliatesService.updateCommissionRule(id, body);
    }
    async getAllWithdrawals() {
        return this.affiliatesService.getAllWithdrawals();
    }
    async processWithdrawal(id, status) {
        return this.affiliatesService.processWithdrawal(id, status);
    }
    async uploadMaterialFile(file) {
        if (!file)
            throw new common_1.BadRequestException('No file provided');
        cloudinary_1.v2.config({
            cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
            api_key: process.env.CLOUDINARY_API_KEY,
            api_secret: process.env.CLOUDINARY_API_SECRET,
        });
        return new Promise((resolve, reject) => {
            const uploadStream = cloudinary_1.v2.uploader.upload_stream({ resource_type: 'auto', folder: 'haiil_affiliates' }, (error, result) => {
                if (error || !result)
                    return reject(new common_1.BadRequestException('Upload failed'));
                resolve({ url: result.secure_url });
            });
            const readable = new stream.PassThrough();
            readable.end(file.buffer);
            readable.pipe(uploadStream);
        });
    }
    async getAllMaterials() {
        return this.affiliatesService.getAllMaterials();
    }
    async createMaterial(body) {
        return this.affiliatesService.createMaterial(body);
    }
    async updateMaterial(id, body) {
        return this.affiliatesService.updateMaterial(id, body);
    }
    async deleteMaterial(id) {
        return this.affiliatesService.deleteMaterial(id);
    }
};
exports.AdminAffiliatesController = AdminAffiliatesController;
__decorate([
    (0, common_1.Get)(),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "getAllAffiliates", null);
__decorate([
    (0, common_1.Put)(':id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "updateStatus", null);
__decorate([
    (0, common_1.Get)('rules'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "getRules", null);
__decorate([
    (0, common_1.Post)('rules'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "createRule", null);
__decorate([
    (0, common_1.Put)('rules/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "updateRule", null);
__decorate([
    (0, common_1.Get)('withdrawals'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "getAllWithdrawals", null);
__decorate([
    (0, common_1.Put)('withdrawals/:id/status'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('status')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "processWithdrawal", null);
__decorate([
    (0, common_1.Post)('materials/upload'),
    (0, common_1.UseInterceptors)((0, platform_express_1.FileInterceptor)('file')),
    __param(0, (0, common_1.UploadedFile)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "uploadMaterialFile", null);
__decorate([
    (0, common_1.Get)('materials'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "getAllMaterials", null);
__decorate([
    (0, common_1.Post)('materials'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "createMaterial", null);
__decorate([
    (0, common_1.Put)('materials/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "updateMaterial", null);
__decorate([
    (0, common_1.Delete)('materials/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], AdminAffiliatesController.prototype, "deleteMaterial", null);
exports.AdminAffiliatesController = AdminAffiliatesController = __decorate([
    (0, common_1.Controller)('admin/affiliates'),
    __metadata("design:paramtypes", [affiliates_service_1.AffiliatesService])
], AdminAffiliatesController);
//# sourceMappingURL=affiliates.controller.js.map