import { Controller, Post, Body } from '@nestjs/common';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  async signup(@Body() body: any) {
    return this.authService.signup(body);
  }

  @Post('login')
  async login(@Body() body: any) {
    return this.authService.login(body);
  }

  @Post('affiliate/signup')
  async affiliateSignup(@Body() body: any) {
    return this.authService.affiliateSignup(body);
  }

  @Post('affiliate/login')
  async affiliateLogin(@Body() body: any) {
    return this.authService.affiliateLogin(body);
  }

  @Post('mark-paid')
  async markPaid(@Body() body: { adminId: string; tier?: string; price?: number }) {
    return this.authService.markPaid(body.adminId, body.tier, body.price);
  }

  @Post('verify-payment')
  async verifyPayment(@Body() body: { adminId: string; txRef: string; tier?: string; price?: number }) {
    return this.authService.verifyPayment(body.adminId, body.txRef, body.tier, body.price);
  }
}
