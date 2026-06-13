"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AppModule = void 0;
const common_1 = require("@nestjs/common");
const app_controller_1 = require("./app.controller");
const app_service_1 = require("./app.service");
const users_module_1 = require("./modules/users/users.module");
const gyms_module_1 = require("./modules/gyms/gyms.module");
const workouts_module_1 = require("./modules/workouts/workouts.module");
const nutrition_module_1 = require("./modules/nutrition/nutrition.module");
const auth_module_1 = require("./modules/auth/auth.module");
const admin_module_1 = require("./modules/admin/admin.module");
const schedule_1 = require("@nestjs/schedule");
const members_module_1 = require("./modules/members/members.module");
const marketplace_module_1 = require("./modules/marketplace/marketplace.module");
const ai_core_module_1 = require("./modules/ai-core/ai-core.module");
let AppModule = class AppModule {
};
exports.AppModule = AppModule;
exports.AppModule = AppModule = __decorate([
    (0, common_1.Module)({
        imports: [users_module_1.UsersModule, gyms_module_1.GymsModule, workouts_module_1.WorkoutsModule, nutrition_module_1.NutritionModule, auth_module_1.AuthModule, admin_module_1.AdminModule, members_module_1.MembersModule, schedule_1.ScheduleModule.forRoot(), marketplace_module_1.MarketplaceModule, ai_core_module_1.AiCoreModule],
        controllers: [app_controller_1.AppController],
        providers: [app_service_1.AppService],
    })
], AppModule);
//# sourceMappingURL=app.module.js.map