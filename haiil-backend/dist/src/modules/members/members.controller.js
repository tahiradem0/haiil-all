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
exports.MembersController = void 0;
const common_1 = require("@nestjs/common");
const members_service_1 = require("./members.service");
let MembersController = class MembersController {
    membersService;
    constructor(membersService) {
        this.membersService = membersService;
    }
    async syncApps() {
        return this.membersService.syncAppUsers();
    }
    async generateQrPass(contact) {
        return this.membersService.generateQrPass(contact);
    }
    async scanQrPass(qrToken, gymId) {
        return this.membersService.scanQrPass(qrToken, gymId);
    }
    async addMember(gymId, name, phone, email, plan, duration) {
        return this.membersService.addMember(gymId, name, phone, email, plan, duration);
    }
    async getMembersByGym(gymId) {
        return this.membersService.getMembersByGym(gymId);
    }
    async deletePlan(planId) {
        return this.membersService.deletePlan(planId);
    }
    async deleteMember(id) {
        return this.membersService.deleteMemberById(id);
    }
    async toggleFreeze(id) {
        return this.membersService.toggleFreeze(id);
    }
    async changePlan(id, plan, duration) {
        return this.membersService.changePlan(id, plan, duration);
    }
    async requestOtp(contact) {
        return this.membersService.requestOtp(contact);
    }
    async verifyCode(phone, code) {
        return this.membersService.verifyCode(phone, code);
    }
    async setPin(contact, pin) {
        return this.membersService.setPin(contact, pin);
    }
    async verifyPin(contact, pin) {
        return this.membersService.verifyPin(contact, pin);
    }
    async saveOnboardingProfile(contact, profile) {
        return this.membersService.saveOnboardingProfile(contact, profile);
    }
    async handleChapaReturn(txRef, billId, ampBillId, appReturnUrl) {
        return this.membersService.handleChapaReturn(txRef, billId || ampBillId, appReturnUrl);
    }
    async getBillsByPhone(phone) {
        return this.membersService.getPendingBillsByPhone(phone);
    }
    async payBill(billId, appUserId) {
        return this.membersService.payBill(billId, appUserId);
    }
    async getGymProfile(gymId) {
        return this.membersService.getGymProfile(gymId);
    }
    async updateGymProfile(gymId, gymName, phone, address, maxCapacity, openingTime, closingTime, logoUrl, gallery, additionalPhones, additionalEmails, latitude, longitude) {
        return this.membersService.updateGymProfile(gymId, gymName, phone, address, maxCapacity, openingTime, closingTime, logoUrl, gallery, additionalPhones, additionalEmails, latitude, longitude);
    }
    async getTransactionsByGym(gymId) {
        return this.membersService.getTransactionsByGym(gymId);
    }
    async recordCashPayment(gymId, memberName, phone, planId, months, amount) {
        return this.membersService.recordCashPayment(gymId, memberName, phone, planId, months, amount);
    }
    async getPlansByGym(gymId) {
        return this.membersService.getPlansByGym(gymId);
    }
    async addPlan(gymId, name, price, currency, duration, features) {
        return this.membersService.addPlan(gymId, { name, price, currency, duration, features });
    }
    async updatePlan(planId, name, price, currency, duration, features, active) {
        return this.membersService.updatePlan(planId, { name, price, currency, duration, features, active });
    }
    async getMobileUserProfile(contact) {
        return this.membersService.getMobileUserProfile(contact);
    }
    async updateMobileUserProfile(contact, name, email, daily_budget, meals_today_override, current_sickness, weekly_feedback) {
        return this.membersService.updateMobileUserProfile(contact, {
            name, email, daily_budget, meals_today_override, current_sickness, weekly_feedback
        });
    }
    async updateBiometrics(contact, data) {
        return this.membersService.updateBiometrics(contact, data);
    }
    async logHydration(contact, amount_ml) {
        return this.membersService.logHydration(contact, amount_ml);
    }
    async updateWeeklySchedule(contact, schedule) {
        return this.membersService.updateWeeklySchedule(contact, schedule);
    }
    async updateBirthday(contact, dateOfBirth) {
        return this.membersService.updateBirthday(contact, dateOfBirth);
    }
    async updateAvatarColor(contact, avatarColor) {
        return this.membersService.updateAvatarColor(contact, avatarColor);
    }
    async initializeChapaPayment(billId, returnUrl) {
        return this.membersService.initializeChapaPayment(billId, returnUrl);
    }
    async verifyChapaPayment(txRef, billId) {
        return this.membersService.verifyChapaPayment(txRef, billId);
    }
    async checkInMember(data) {
        return this.membersService.checkInMember(data.contact, data.memberId);
    }
    async getAttendanceLogs(contact) {
        return this.membersService.getAttendanceLogs(contact);
    }
    async toggleCheckIn(id) {
        return this.membersService.toggleCheckIn(id);
    }
    async getGymAttendanceLogs(gymId) {
        return this.membersService.getGymAttendanceLogs(gymId);
    }
    async debugMembers() {
        const appUsers = await this.membersService['prisma'].app_users.findMany();
        for (const appUser of appUsers) {
            if (appUser.phone) {
                await this.membersService['prisma'].gymMember.updateMany({
                    where: { phone: appUser.phone, appUserId: null },
                    data: { appUserId: appUser.user_id }
                });
            }
        }
        return this.membersService['prisma'].gymMember.findMany();
    }
};
exports.MembersController = MembersController;
__decorate([
    (0, common_1.Get)('sync-apps'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "syncApps", null);
__decorate([
    (0, common_1.Get)('qr-pass/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "generateQrPass", null);
__decorate([
    (0, common_1.Post)('scan-qr'),
    __param(0, (0, common_1.Body)('qrToken')),
    __param(1, (0, common_1.Body)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "scanQrPass", null);
__decorate([
    (0, common_1.Post)('add'),
    __param(0, (0, common_1.Body)('gymId')),
    __param(1, (0, common_1.Body)('name')),
    __param(2, (0, common_1.Body)('phone')),
    __param(3, (0, common_1.Body)('email')),
    __param(4, (0, common_1.Body)('plan')),
    __param(5, (0, common_1.Body)('duration')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, String, Number]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "addMember", null);
__decorate([
    (0, common_1.Get)('gym/:gymId'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getMembersByGym", null);
__decorate([
    (0, common_1.Delete)('plans/:planId'),
    __param(0, (0, common_1.Param)('planId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "deletePlan", null);
__decorate([
    (0, common_1.Delete)(':id'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "deleteMember", null);
__decorate([
    (0, common_1.Put)(':id/freeze'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "toggleFreeze", null);
__decorate([
    (0, common_1.Put)(':id/plan'),
    __param(0, (0, common_1.Param)('id')),
    __param(1, (0, common_1.Body)('plan')),
    __param(2, (0, common_1.Body)('duration')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Number]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "changePlan", null);
__decorate([
    (0, common_1.Post)('request-otp'),
    __param(0, (0, common_1.Body)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "requestOtp", null);
__decorate([
    (0, common_1.Post)('verify'),
    __param(0, (0, common_1.Body)('phone')),
    __param(1, (0, common_1.Body)('code')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "verifyCode", null);
__decorate([
    (0, common_1.Post)('set-pin'),
    __param(0, (0, common_1.Body)('contact')),
    __param(1, (0, common_1.Body)('pin')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "setPin", null);
__decorate([
    (0, common_1.Post)('verify-pin'),
    __param(0, (0, common_1.Body)('contact')),
    __param(1, (0, common_1.Body)('pin')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "verifyPin", null);
__decorate([
    (0, common_1.Post)('onboard'),
    __param(0, (0, common_1.Body)('contact')),
    __param(1, (0, common_1.Body)('profile')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "saveOnboardingProfile", null);
__decorate([
    (0, common_1.Get)('bills/chapa-return'),
    (0, common_1.Header)('Content-Type', 'text/html'),
    __param(0, (0, common_1.Query)('tx_ref')),
    __param(1, (0, common_1.Query)('bill_id')),
    __param(2, (0, common_1.Query)('amp;bill_id')),
    __param(3, (0, common_1.Query)('app_return_url')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "handleChapaReturn", null);
__decorate([
    (0, common_1.Get)('bills/:phone'),
    __param(0, (0, common_1.Param)('phone')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getBillsByPhone", null);
__decorate([
    (0, common_1.Post)('bills/:billId/pay'),
    __param(0, (0, common_1.Param)('billId')),
    __param(1, (0, common_1.Body)('appUserId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "payBill", null);
__decorate([
    (0, common_1.Get)('gym-profile/:gymId'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getGymProfile", null);
__decorate([
    (0, common_1.Put)('gym-profile/:gymId'),
    __param(0, (0, common_1.Param)('gymId')),
    __param(1, (0, common_1.Body)('gymName')),
    __param(2, (0, common_1.Body)('phone')),
    __param(3, (0, common_1.Body)('address')),
    __param(4, (0, common_1.Body)('maxCapacity')),
    __param(5, (0, common_1.Body)('openingTime')),
    __param(6, (0, common_1.Body)('closingTime')),
    __param(7, (0, common_1.Body)('logoUrl')),
    __param(8, (0, common_1.Body)('gallery')),
    __param(9, (0, common_1.Body)('additionalPhones')),
    __param(10, (0, common_1.Body)('additionalEmails')),
    __param(11, (0, common_1.Body)('latitude')),
    __param(12, (0, common_1.Body)('longitude')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, Number, String, String, String, Array, Array, Array, Number, Number]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "updateGymProfile", null);
__decorate([
    (0, common_1.Get)('transactions/:gymId'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getTransactionsByGym", null);
__decorate([
    (0, common_1.Post)('transactions/record'),
    __param(0, (0, common_1.Body)('gymId')),
    __param(1, (0, common_1.Body)('memberName')),
    __param(2, (0, common_1.Body)('phone')),
    __param(3, (0, common_1.Body)('planId')),
    __param(4, (0, common_1.Body)('months')),
    __param(5, (0, common_1.Body)('amount')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, Number, Number]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "recordCashPayment", null);
__decorate([
    (0, common_1.Get)('plans/:gymId'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getPlansByGym", null);
__decorate([
    (0, common_1.Post)('plans/add'),
    __param(0, (0, common_1.Body)('gymId')),
    __param(1, (0, common_1.Body)('name')),
    __param(2, (0, common_1.Body)('price')),
    __param(3, (0, common_1.Body)('currency')),
    __param(4, (0, common_1.Body)('duration')),
    __param(5, (0, common_1.Body)('features')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Number, String, String, Array]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "addPlan", null);
__decorate([
    (0, common_1.Put)('plans/:planId'),
    __param(0, (0, common_1.Param)('planId')),
    __param(1, (0, common_1.Body)('name')),
    __param(2, (0, common_1.Body)('price')),
    __param(3, (0, common_1.Body)('currency')),
    __param(4, (0, common_1.Body)('duration')),
    __param(5, (0, common_1.Body)('features')),
    __param(6, (0, common_1.Body)('active')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, Number, String, String, Array, Boolean]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "updatePlan", null);
__decorate([
    (0, common_1.Get)('mobile-profile/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getMobileUserProfile", null);
__decorate([
    (0, common_1.Put)('mobile-profile/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __param(1, (0, common_1.Body)('name')),
    __param(2, (0, common_1.Body)('email')),
    __param(3, (0, common_1.Body)('daily_budget')),
    __param(4, (0, common_1.Body)('meals_today_override')),
    __param(5, (0, common_1.Body)('current_sickness')),
    __param(6, (0, common_1.Body)('weekly_feedback')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String, String, String, Number, Array, Object]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "updateMobileUserProfile", null);
__decorate([
    (0, common_1.Put)('biometrics/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "updateBiometrics", null);
__decorate([
    (0, common_1.Post)('hydration/log/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __param(1, (0, common_1.Body)('amount_ml')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "logHydration", null);
__decorate([
    (0, common_1.Put)('schedule/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Object]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "updateWeeklySchedule", null);
__decorate([
    (0, common_1.Put)('birthday/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __param(1, (0, common_1.Body)('dateOfBirth')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "updateBirthday", null);
__decorate([
    (0, common_1.Put)('avatar-color/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __param(1, (0, common_1.Body)('avatarColor')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "updateAvatarColor", null);
__decorate([
    (0, common_1.Post)('bills/:billId/pay-chapa'),
    __param(0, (0, common_1.Param)('billId')),
    __param(1, (0, common_1.Body)('returnUrl')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "initializeChapaPayment", null);
__decorate([
    (0, common_1.Post)('bills/chapa-verify/:txRef'),
    __param(0, (0, common_1.Param)('txRef')),
    __param(1, (0, common_1.Body)('billId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "verifyChapaPayment", null);
__decorate([
    (0, common_1.Post)('attendance/check-in'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "checkInMember", null);
__decorate([
    (0, common_1.Get)('attendance/:contact'),
    __param(0, (0, common_1.Param)('contact')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getAttendanceLogs", null);
__decorate([
    (0, common_1.Post)(':id/checkin'),
    __param(0, (0, common_1.Param)('id')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "toggleCheckIn", null);
__decorate([
    (0, common_1.Get)('gym/:gymId/attendance-logs'),
    __param(0, (0, common_1.Param)('gymId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String]),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "getGymAttendanceLogs", null);
__decorate([
    (0, common_1.Get)('debug-members'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", Promise)
], MembersController.prototype, "debugMembers", null);
exports.MembersController = MembersController = __decorate([
    (0, common_1.Controller)('members'),
    __metadata("design:paramtypes", [members_service_1.MembersService])
], MembersController);
//# sourceMappingURL=members.controller.js.map