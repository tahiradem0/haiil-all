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
exports.GroupProgramsController = void 0;
const common_1 = require("@nestjs/common");
const group_programs_service_1 = require("./group-programs.service");
let GroupProgramsController = class GroupProgramsController {
    programsService;
    constructor(programsService) {
        this.programsService = programsService;
    }
    getTrainers(gymId) {
        return this.programsService.getTrainers(gymId);
    }
    getTrainerById(id) {
        return this.programsService.getTrainerById(id);
    }
    createTrainer(data) {
        return this.programsService.createTrainer(data);
    }
    updateTrainer(id, data) {
        return this.programsService.updateTrainer(id, data);
    }
    deleteTrainer(id) {
        return this.programsService.deleteTrainer(id);
    }
    trainerLogin(data) {
        return this.programsService.trainerLogin(data);
    }
    getPrograms(gymId) {
        return this.programsService.getPrograms(gymId);
    }
    getProgramById(id) {
        return this.programsService.getProgramById(id);
    }
    createProgram(data) {
        return this.programsService.createProgram(data);
    }
    updateProgram(id, data) {
        return this.programsService.updateProgram(id, data);
    }
    enrollMember(programId, memberId) {
        return this.programsService.enrollMember(programId, memberId);
    }
    dropEnrollment(programId, memberId) {
        return this.programsService.dropEnrollment(programId, memberId);
    }
};
exports.GroupProgramsController = GroupProgramsController;
__decorate([
    (0, common_1.Get)('gym/:gymId/trainers'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "getTrainers", null);
__decorate([
    (0, common_1.Get)('trainers/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "getTrainerById", null);
__decorate([
    (0, common_1.Post)('trainers'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "createTrainer", null);
__decorate([
    (0, common_1.Put)('trainers/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "updateTrainer", null);
__decorate([
    (0, common_1.Delete)('trainers/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "deleteTrainer", null);
__decorate([
    (0, common_1.Post)('trainers/login'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "trainerLogin", null);
__decorate([
    (0, common_1.Get)('gym/:gymId/programs'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "getPrograms", null);
__decorate([
    (0, common_1.Get)('programs/:id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "getProgramById", null);
__decorate([
    (0, common_1.Post)('programs'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "createProgram", null);
__decorate([
    (0, common_1.Put)('programs/:id'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "updateProgram", null);
__decorate([
    (0, common_1.Post)('programs/:programId/enroll/:memberId'),
    __param(0, (0, common_1.Param)('programId')),
    __param(1, (0, common_1.Param)('memberId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "enrollMember", null);
__decorate([
    (0, common_1.Delete)('programs/:programId/enroll/:memberId'),
    __param(0, (0, common_1.Param)('programId')),
    __param(1, (0, common_1.Param)('memberId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", void 0)
], GroupProgramsController.prototype, "dropEnrollment", null);
exports.GroupProgramsController = GroupProgramsController = __decorate([
    (0, common_1.Controller)('group-programs'),
    __metadata("design:paramtypes", [group_programs_service_1.GroupProgramsService])
], GroupProgramsController);
//# sourceMappingURL=group-programs.controller.js.map