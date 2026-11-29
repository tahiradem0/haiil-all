import { Controller, Post, Body, Get, Param, Patch, Delete, Put, Query, Header } from '@nestjs/common';
import { MembersService } from './members.service';

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Get('sync-apps')
  async syncApps() {
    return this.membersService.syncAppUsers();
  }

  @Get('qr-pass/:contact')
  async generateQrPass(@Param('contact') contact: string) {
    return this.membersService.generateQrPass(contact);
  }

  @Post('scan-qr')
  async scanQrPass(
    @Body('qrToken') qrToken: string,
    @Body('gymId') gymId: string,
  ) {
    return this.membersService.scanQrPass(qrToken, gymId);
  }

  @Post('add')
  async addMember(
    @Body('gymId') gymId: string,
    @Body('name') name: string,
    @Body('phone') phone: string,
    @Body('email') email: string,
    @Body('plan') plan: string,
    @Body('duration') duration: number,
  ) {
    return this.membersService.addMember(gymId, name, phone, email, plan, duration);
  }

  @Get('gym/:gymId')
  async getMembersByGym(@Param('gymId') gymId: string) {
    return this.membersService.getMembersByGym(gymId);
  }

  @Delete('plans/:planId')
  async deletePlan(@Param('planId') planId: string) {
    return this.membersService.deletePlan(planId);
  }

  @Delete(':id')
  async deleteMember(@Param('id') id: string) {
    return this.membersService.deleteMemberById(id);
  }

  @Put(':id/freeze')
  async toggleFreeze(@Param('id') id: string) {
    return this.membersService.toggleFreeze(id);
  }

  @Put(':id/plan')
  async changePlan(
    @Param('id') id: string,
    @Body('plan') plan: string,
    @Body('duration') duration: number
  ) {
    return this.membersService.changePlan(id, plan, duration);
  }

  @Post('request-otp')
  async requestOtp(@Body('contact') contact: string) {
    return this.membersService.requestOtp(contact);
  }

  @Post('verify')
  async verifyCode(
    @Body('phone') phone: string, // Kept as phone for backward compatibility, but conceptually it is contact
    @Body('code') code: string,
  ) {
    return this.membersService.verifyCode(phone, code);
  }

  @Post('set-pin')
  async setPin(
    @Body('contact') contact: string,
    @Body('pin') pin: string,
  ) {
    return this.membersService.setPin(contact, pin);
  }

  @Post('verify-pin')
  async verifyPin(
    @Body('contact') contact: string,
    @Body('pin') pin: string,
  ) {
    return this.membersService.verifyPin(contact, pin);
  }

  @Post('onboard')
  async saveOnboardingProfile(
    @Body('contact') contact: string,
    @Body('profile') profile: any,
  ) {
    return this.membersService.saveOnboardingProfile(contact, profile);
  }

  @Get('bills/chapa-return')
  @Header('Content-Type', 'text/html')
  async handleChapaReturn(
    @Query('tx_ref') txRef: string,
    @Query('bill_id') billId: string,
    @Query('amp;bill_id') ampBillId: string,
    @Query('app_return_url') appReturnUrl: string,
  ) {
    return this.membersService.handleChapaReturn(txRef, billId || ampBillId, appReturnUrl);
  }

  @Get('bills/:phone')
  async getBillsByPhone(@Param('phone') phone: string) {
    return this.membersService.getPendingBillsByPhone(phone);
  }

  @Post('bills/:billId/pay')
  async payBill(
    @Param('billId') billId: string,
    @Body('appUserId') appUserId?: string,
  ) {
    return this.membersService.payBill(billId, appUserId);
  }

  @Get('gym-profile/:gymId')
  async getGymProfile(@Param('gymId') gymId: string) {
    return this.membersService.getGymProfile(gymId);
  }

  @Put('gym-profile/:gymId')
  async updateGymProfile(
    @Param('gymId') gymId: string,
    @Body('gymName') gymName: string,
    @Body('phone') phone: string,
    @Body('address') address: string,
    @Body('maxCapacity') maxCapacity: number,
    @Body('openingTime') openingTime: string,
    @Body('closingTime') closingTime: string,
    @Body('logoUrl') logoUrl?: string,
    @Body('gallery') gallery?: string[],
    @Body('additionalPhones') additionalPhones?: string[],
    @Body('additionalEmails') additionalEmails?: string[],
    @Body('latitude') latitude?: number,
    @Body('longitude') longitude?: number,
  ) {
    return this.membersService.updateGymProfile(
      gymId,
      gymName,
      phone,
      address,
      maxCapacity,
      openingTime,
      closingTime,
      logoUrl,
      gallery,
      additionalPhones,
      additionalEmails,
      latitude,
      longitude,
    );
  }

  // --- Gym Transactions & Revenue ---

  @Get('transactions/:gymId')
  async getTransactionsByGym(@Param('gymId') gymId: string) {
    return this.membersService.getTransactionsByGym(gymId);
  }

  @Post('transactions/record')
  async recordCashPayment(
    @Body('gymId') gymId: string,
    @Body('memberName') memberName: string,
    @Body('phone') phone: string,
    @Body('planId') planId: string,
    @Body('months') months: number,
    @Body('amount') amount: number,
  ) {
    return this.membersService.recordCashPayment(gymId, memberName, phone, planId, months, amount);
  }

  // --- Gym Subscription Plans ---

  @Get('plans/:gymId')
  async getPlansByGym(@Param('gymId') gymId: string) {
    return this.membersService.getPlansByGym(gymId);
  }

  @Post('plans/add')
  async addPlan(
    @Body('gymId') gymId: string,
    @Body('name') name: string,
    @Body('price') price: number,
    @Body('currency') currency?: string,
    @Body('duration') duration?: string,
    @Body('features') features?: string[],
  ) {
    return this.membersService.addPlan(gymId, { name, price, currency, duration, features });
  }

  @Put('plans/:planId')
  async updatePlan(
    @Param('planId') planId: string,
    @Body('name') name?: string,
    @Body('price') price?: number,
    @Body('currency') currency?: string,
    @Body('duration') duration?: string,
    @Body('features') features?: string[],
    @Body('active') active?: boolean,
  ) {
    return this.membersService.updatePlan(planId, { name, price, currency, duration, features, active });
  }

  @Get('mobile-profile/:contact')
  async getMobileUserProfile(@Param('contact') contact: string) {
    return this.membersService.getMobileUserProfile(contact);
  }

  @Put('mobile-profile/:contact')
  async updateMobileUserProfile(
    @Param('contact') contact: string,
    @Body('name') name?: string,
    @Body('email') email?: string,
    @Body('daily_budget') daily_budget?: string,
    @Body('meals_today_override') meals_today_override?: number,
    @Body('current_sickness') current_sickness?: string[],
    @Body('weekly_feedback') weekly_feedback?: any,
  ) {
    return this.membersService.updateMobileUserProfile(contact, { 
      name, email, daily_budget, meals_today_override, current_sickness, weekly_feedback 
    });
  }

  @Put('biometrics/:contact')
  async updateBiometrics(
    @Param('contact') contact: string,
    @Body() data: { weight?: number, height?: number, waist?: number, chest?: number, bodyFat?: number, goal?: string }
  ) {
    return this.membersService.updateBiometrics(contact, data);
  }

  @Put('hydration-factors/:contact')
  async updateHydrationFactors(
    @Param('contact') contact: string,
    @Body('hydration_factors') hydration_factors: string[]
  ) {
    return this.membersService.updateHydrationFactors(contact, hydration_factors || []);
  }

  @Post('hydration/log/:contact')
  async logHydration(
    @Param('contact') contact: string,
    @Body('amount_ml') amount_ml: number
  ) {
    return this.membersService.logHydration(contact, amount_ml);
  }

  @Put('schedule/:contact')
  async updateWeeklySchedule(
    @Param('contact') contact: string,
    @Body() schedule: any
  ) {
    return this.membersService.updateWeeklySchedule(contact, schedule);
  }

  @Put('birthday/:contact')
  async updateBirthday(
    @Param('contact') contact: string,
    @Body('dateOfBirth') dateOfBirth: string
  ) {
    return this.membersService.updateBirthday(contact, dateOfBirth);
  }

  @Put('avatar-color/:contact')
  async updateAvatarColor(
    @Param('contact') contact: string,
    @Body('avatarColor') avatarColor: string
  ) {
    return this.membersService.updateAvatarColor(contact, avatarColor);
  }

  @Post('bills/:billId/pay-chapa')
  async initializeChapaPayment(
    @Param('billId') billId: string,
    @Body('returnUrl') returnUrl: string,
  ) {
    return this.membersService.initializeChapaPayment(billId, returnUrl);
  }

  @Post('bills/chapa-webhook')
  async chapaWebhook(@Body() data: any) {
    if (data?.tx_ref) {
      await this.membersService.verifyChapaPayment(data.tx_ref, data.bill_id).catch(() => null);
    }
    return { status: 'ok' };
  }

  @Post('bills/chapa-verify/:txRef')
  async verifyChapaPayment(
    @Param('txRef') txRef: string,
    @Body('billId') billId?: string,
  ) {
    return this.membersService.verifyChapaPayment(txRef, billId);
  }

  @Get('bills/chapa-verify/:txRef')
  async verifyChapaPaymentGet(
    @Param('txRef') txRef: string,
    @Query('billId') billId?: string,
  ) {
    return this.membersService.verifyChapaPayment(txRef, billId);
  }

  @Get('chapa-verify/:txRef')
  async verifyChapaPaymentLegacy(
    @Param('txRef') txRef: string,
    @Query('billId') billId?: string,
  ) {
    return this.membersService.verifyChapaPayment(txRef, billId);
  }
  @Post('attendance/check-in')
  async checkInMember(@Body() data: { contact?: string, memberId?: string }) {
    return this.membersService.checkInMember(data.contact, data.memberId);
  }

  @Get('attendance/:contact')
  async getAttendanceLogs(@Param('contact') contact: string) {
    return this.membersService.getAttendanceLogs(contact);
  }

  @Post(':id/checkin')
  async toggleCheckIn(@Param('id') id: string) {
    return this.membersService.toggleCheckIn(id);
  }

  @Get('gym/:gymId/attendance-logs')
  async getGymAttendanceLogs(@Param('gymId') gymId: string) {
    return this.membersService.getGymAttendanceLogs(gymId);
  }

  @Get('debug-members')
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
}
