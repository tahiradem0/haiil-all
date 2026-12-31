import {
  Controller,
  Post,
  Body,
  Get,
  Param,
  Delete,
  Put,
  Query,
  Header,
  UseGuards,
  Req,
} from '@nestjs/common';
import { MembersService } from './members.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { DeviceKeyGuard } from '../../common/guards/device-key.guard';
import { assertOwnContact } from '../../common/utils/ownership.util';

const OWN_ACCOUNT_MSG = 'You can only access your own account.';

const MEMBER_ROLES = ['member', 'gym_admin', 'superadmin'] as const;
const GYM_ROLES = ['gym_admin', 'superadmin'] as const;

@Controller('members')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Roles('superadmin')
  @Get('sync-apps')
  async syncApps() {
    return this.membersService.syncAppUsers();
  }

  @Roles(...MEMBER_ROLES)
  @Get('qr-pass/:contact')
  async generateQrPass(@Param('contact') contact: string, @Req() req?: any) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.generateQrPass(contact);
  }

  @Public()
  @UseGuards(DeviceKeyGuard)
  @Post('scan-qr')
  async scanQrPass(
    @Body('qrToken') qrToken: string,
    @Body('gymId') gymId: string,
  ) {
    return this.membersService.scanQrPass(qrToken, gymId);
  }

  @Roles(...GYM_ROLES)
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

  @Roles(...GYM_ROLES)
  @Get('gym/:gymId')
  async getMembersByGym(@Param('gymId') gymId: string) {
    return this.membersService.getMembersByGym(gymId);
  }

  @Roles(...GYM_ROLES)
  @Delete('plans/:planId')
  async deletePlan(@Param('planId') planId: string, @Req() req: any) {
    return this.membersService.deletePlan(planId, req.user);
  }

  @Roles(...GYM_ROLES)
  @Delete(':id')
  async deleteMember(@Param('id') id: string, @Req() req: any) {
    return this.membersService.deleteMemberById(id, req.user);
  }

  @Roles(...GYM_ROLES)
  @Put(':id/freeze')
  async toggleFreeze(@Param('id') id: string, @Req() req: any) {
    return this.membersService.toggleFreeze(id, req.user);
  }

  @Roles(...GYM_ROLES)
  @Put(':id/plan')
  async changePlan(
    @Param('id') id: string,
    @Body('plan') plan: string,
    @Body('duration') duration: number,
    @Req() req: any,
  ) {
    return this.membersService.changePlan(id, plan, duration, req.user);
  }

  @Public()
  @Post('request-otp')
  async requestOtp(@Body('contact') contact: string) {
    return this.membersService.requestOtp(contact);
  }

  @Public()
  @Post('verify')
  async verifyCode(
    @Body('phone') phone: string, // Kept as phone for backward compatibility, but conceptually it is contact
    @Body('code') code: string,
  ) {
    return this.membersService.verifyCode(phone, code);
  }

  @Public()
  @Post('set-pin')
  async setPin(
    @Body('contact') contact: string,
    @Body('pin') pin: string,
    @Body('otpSession') otpSession?: string,
  ) {
    return this.membersService.setPin(contact, pin, otpSession);
  }

  @Public()
  @Post('verify-pin')
  async verifyPin(
    @Body('contact') contact: string,
    @Body('pin') pin: string,
  ) {
    return this.membersService.verifyPin(contact, pin);
  }

  @Roles(...MEMBER_ROLES)
  @Post('onboard')
  async saveOnboardingProfile(
    @Body('contact') contact: string,
    @Body('profile') profile: any,
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.saveOnboardingProfile(contact, profile);
  }

  @Public()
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

  @Roles(...MEMBER_ROLES)
  @Get('bills/:phone')
  async getBillsByPhone(@Param('phone') phone: string, @Req() req?: any) {
    assertOwnContact(req?.user, phone, OWN_ACCOUNT_MSG);
    return this.membersService.getPendingBillsByPhone(phone);
  }

  @Roles(...GYM_ROLES)
  @Post('bills/:billId/pay')
  async payBill(
    @Param('billId') billId: string,
    @Body('appUserId') appUserId: string | undefined,
    @Req() req: any,
  ) {
    return this.membersService.payBill(billId, appUserId, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Get('gym-profile/:gymId')
  async getGymProfile(@Param('gymId') gymId: string) {
    return this.membersService.getGymProfile(gymId);
  }

  @Roles(...GYM_ROLES)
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

  @Roles(...GYM_ROLES)
  @Get('transactions/:gymId')
  async getTransactionsByGym(@Param('gymId') gymId: string) {
    return this.membersService.getTransactionsByGym(gymId);
  }

  @Roles(...GYM_ROLES)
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

  @Roles(...MEMBER_ROLES)
  @Get('plans/:gymId')
  async getPlansByGym(@Param('gymId') gymId: string) {
    return this.membersService.getPlansByGym(gymId);
  }

  @Roles(...GYM_ROLES)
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

  @Roles(...GYM_ROLES)
  @Put('plans/:planId')
  async updatePlan(
    @Param('planId') planId: string,
    @Body('name') name?: string,
    @Body('price') price?: number,
    @Body('currency') currency?: string,
    @Body('duration') duration?: string,
    @Body('features') features?: string[],
    @Body('active') active?: boolean,
    @Req() req?: any,
  ) {
    return this.membersService.updatePlan(planId, { name, price, currency, duration, features, active }, req?.user);
  }

  @Roles(...MEMBER_ROLES)
  @Get('mobile-profile/:contact')
  async getMobileUserProfile(@Param('contact') contact: string, @Req() req?: any) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.getMobileUserProfile(contact);
  }

  @Roles(...MEMBER_ROLES)
  @Put('mobile-profile/:contact')
  async updateMobileUserProfile(
    @Param('contact') contact: string,
    @Body() body: any,
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.updateMobileUserProfile(contact, body || {});
  }

  @Roles(...MEMBER_ROLES)
  @Put('biometrics/:contact')
  async updateBiometrics(
    @Param('contact') contact: string,
    @Body() data: { weight?: number, height?: number, waist?: number, chest?: number, bodyFat?: number, goal?: string },
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.updateBiometrics(contact, data);
  }

  @Roles(...MEMBER_ROLES)
  @Put('hydration-factors/:contact')
  async updateHydrationFactors(
    @Param('contact') contact: string,
    @Body('hydration_factors') hydration_factors: string[],
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.updateHydrationFactors(contact, hydration_factors || []);
  }

  @Roles(...MEMBER_ROLES)
  @Post('hydration/log/:contact')
  async logHydration(
    @Param('contact') contact: string,
    @Body('amount_ml') amount_ml: number,
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.logHydration(contact, amount_ml);
  }

  @Roles(...MEMBER_ROLES)
  @Put('schedule/:contact')
  async updateWeeklySchedule(
    @Param('contact') contact: string,
    @Body() schedule: any,
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.updateWeeklySchedule(contact, schedule);
  }

  @Roles(...MEMBER_ROLES)
  @Get('schedule/compare/:contact')
  async compareWeeklySchedule(
    @Param('contact') contact: string,
    @Query('style') style?: string,
    @Query('goal') goal?: string,
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.compareWeeklySchedule(contact, style, goal);
  }

  @Roles(...MEMBER_ROLES)
  @Put('birthday/:contact')
  async updateBirthday(
    @Param('contact') contact: string,
    @Body('dateOfBirth') dateOfBirth: string,
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.updateBirthday(contact, dateOfBirth);
  }

  @Roles(...MEMBER_ROLES)
  @Put('avatar-color/:contact')
  async updateAvatarColor(
    @Param('contact') contact: string,
    @Body('avatarColor') avatarColor: string,
    @Req() req?: any,
  ) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.updateAvatarColor(contact, avatarColor);
  }

  @Roles(...MEMBER_ROLES)
  @Post('bills/:billId/pay-chapa')
  async initializeChapaPayment(
    @Param('billId') billId: string,
    @Body('returnUrl') returnUrl: string,
    @Req() req: any,
  ) {
    return this.membersService.initializeChapaPayment(billId, returnUrl, req.user);
  }

  @Public()
  @Post('bills/chapa-webhook')
  async chapaWebhook(@Body() data: any) {
    if (data?.tx_ref) {
      await this.membersService.verifyChapaPayment(data.tx_ref, data.bill_id).catch(() => null);
    }
    return { status: 'ok' };
  }

  @Public()
  @Post('bills/chapa-verify/:txRef')
  async verifyChapaPayment(
    @Param('txRef') txRef: string,
    @Body('billId') billId?: string,
  ) {
    return this.membersService.verifyChapaPayment(txRef, billId);
  }

  @Public()
  @Get('bills/chapa-verify/:txRef')
  async verifyChapaPaymentGet(
    @Param('txRef') txRef: string,
    @Query('billId') billId?: string,
  ) {
    return this.membersService.verifyChapaPayment(txRef, billId);
  }

  @Public()
  @Get('chapa-verify/:txRef')
  async verifyChapaPaymentLegacy(
    @Param('txRef') txRef: string,
    @Query('billId') billId?: string,
  ) {
    return this.membersService.verifyChapaPayment(txRef, billId);
  }

  @Roles(...MEMBER_ROLES)
  @Post('attendance/check-in')
  async checkInMember(@Body() data: { contact?: string, memberId?: string }, @Req() req: any) {
    return this.membersService.checkInMember(data.contact, data.memberId, req.user);
  }

  @Roles(...MEMBER_ROLES)
  @Get('attendance/:contact')
  async getAttendanceLogs(@Param('contact') contact: string, @Req() req?: any) {
    assertOwnContact(req?.user, contact, OWN_ACCOUNT_MSG);
    return this.membersService.getAttendanceLogs(contact);
  }

  @Roles(...GYM_ROLES)
  @Post(':id/checkin')
  async toggleCheckIn(@Param('id') id: string, @Req() req: any) {
    return this.membersService.toggleCheckIn(id, req.user);
  }

  @Roles(...GYM_ROLES)
  @Post(':id/checkout')
  async checkOutMember(@Param('id') id: string, @Req() req: any) {
    return this.membersService.checkOutMember(id, req.user);
  }

  @Roles(...GYM_ROLES)
  @Get('gym/:gymId/attendance-logs')
  async getGymAttendanceLogs(@Param('gymId') gymId: string) {
    return this.membersService.getGymAttendanceLogs(gymId);
  }
}
