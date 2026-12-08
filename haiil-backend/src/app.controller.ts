import { Controller, Get } from '@nestjs/common';
import { AppService } from './app.service';
import { PrismaService } from './prisma.service';
import { Public } from './common/decorators/public.decorator';

@Controller()
@Public()
export class AppController {
  constructor(
    private readonly appService: AppService,
    private readonly prisma: PrismaService,
  ) {}

  @Get()
  getHello(): string {
    return this.appService.getHello();
  }

  /**
   * Liveness/readiness probe used by uptime monitors and deploys.
   * Never exposes secret values, only whether required config is present.
   */
  @Get('health')
  async health() {
    let database = 'down';
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      database = 'up';
    } catch {
      database = 'down';
    }

    const requiredEnv = [
      'DATABASE_URL',
      'JWT_SECRET',
      'DEVICE_API_KEY',
      'SUPERADMIN_EMAIL',
      'SUPERADMIN_PASSWORD',
    ];
    const missing = requiredEnv.filter((key) => !process.env[key]);

    return {
      status: database === 'up' && missing.length === 0 ? 'ok' : 'degraded',
      database,
      missingEnv: missing,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}
