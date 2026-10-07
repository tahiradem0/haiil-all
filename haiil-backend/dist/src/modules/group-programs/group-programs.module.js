"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GroupProgramsModule = void 0;
const common_1 = require("@nestjs/common");
const group_programs_service_1 = require("./group-programs.service");
const group_programs_controller_1 = require("./group-programs.controller");
const prisma_service_1 = require("../../prisma.service");
let GroupProgramsModule = class GroupProgramsModule {
};
exports.GroupProgramsModule = GroupProgramsModule;
exports.GroupProgramsModule = GroupProgramsModule = __decorate([
    (0, common_1.Module)({
        providers: [group_programs_service_1.GroupProgramsService, prisma_service_1.PrismaService],
        controllers: [group_programs_controller_1.GroupProgramsController]
    })
], GroupProgramsModule);
//# sourceMappingURL=group-programs.module.js.map