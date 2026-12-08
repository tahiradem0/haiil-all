import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import * as crypto from 'crypto';

/**
 * Protects hardware-facing endpoints (door scanners, ESP32 devices).
 * The device must send the shared secret in the X-Device-Key header.
 *
 * Fails closed: if DEVICE_API_KEY is not configured, every request is rejected.
 */
@Injectable()
export class DeviceKeyGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const expected = process.env.DEVICE_API_KEY;
    if (!expected) {
      throw new UnauthorizedException(
        'Device API key is not configured on the server.',
      );
    }

    const request = context.switchToHttp().getRequest();
    const rawProvided = request.headers?.['x-device-key'];
    const provided = Array.isArray(rawProvided) ? rawProvided[0] : rawProvided;

    if (!provided) {
      throw new UnauthorizedException('Invalid device key.');
    }

    const left = Buffer.from(String(provided));
    const right = Buffer.from(String(expected));
    if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) {
      throw new UnauthorizedException('Invalid device key.');
    }

    return true;
  }
}
