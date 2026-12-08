import {
  Controller,
  Post,
  Body,
  Req,
  ForbiddenException,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Public()
  @Post('signup')
  async signup(@Body() body: any) {
    return this.authService.signup(body);
  }

  @Public()
  @Post('login')
  async login(@Body() body: any) {
    return this.authService.login(body);
  }

  @Public()
  @Post('affiliate/signup')
  async affiliateSignup(@Body() body: any) {
    return this.authService.affiliateSignup(body);
  }

  @Public()
  @Post('affiliate/login')
  async affiliateLogin(@Body() body: any) {
    return this.authService.affiliateLogin(body);
  }

  @Roles('superadmin')
  @Post('mark-paid')
  async markPaid(
    @Body() body: { adminId: string; tier?: string; price?: number },
  ) {
    return this.authService.markPaid(body.adminId, body.tier, body.price);
  }

  @Roles('superadmin', 'gym_admin')
  @Post('init-chapa')
  async initChapaPayment(
    @Body() body: { adminId: string; tier?: string; returnUrl?: string },
    @Req() req: any,
  ) {
    this.assertOwnership(req, body.adminId);
    return this.authService.initChapaPayment(body.adminId, body.tier, body.returnUrl);
  }

  @Roles('superadmin', 'gym_admin')
  @Post('verify-payment')
  async verifyPayment(
    @Body()
    body: { adminId: string; txRef: string; tier?: string; price?: number },
    @Req() req: any,
  ) {
    this.assertOwnership(req, body.adminId);
    return this.authService.verifyPayment(
      body.adminId,
      body.txRef,
      body.tier,
      body.price,
    );
  }

  @Roles('superadmin', 'gym_admin')
  @Post('verify-paypal')
  async verifyPaypalPayment(
    @Body() body: { adminId: string; orderId: string; tier?: string },
    @Req() req: any,
  ) {
    this.assertOwnership(req, body.adminId);
    return this.authService.verifyPaypalPayment(body.adminId, body.orderId, body.tier);
  }

  private assertOwnership(req: any, adminId: string) {
    if (req.user?.role === 'superadmin') return;
    if (!req.user?.id || req.user.id !== adminId) {
      throw new ForbiddenException('You can only manage your own subscription.');
    }
  }
}
