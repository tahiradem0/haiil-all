import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ScopeGuard } from './scope.guard';
import { DeviceKeyGuard } from './device-key.guard';
import { RolesGuard } from './roles.guard';
import { sanitizeAppReturnUrl } from '../utils/return-url.util';

function mockHttpContext(req: Record<string, any>): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
    getHandler: () => (() => undefined),
    getClass: () => class TestController {},
  } as unknown as ExecutionContext;
}

describe('Security Guards & Return URL Sanitizer', () => {
  describe('ScopeGuard', () => {
    const guard = new ScopeGuard();

    it('blocks gym_admin from accessing another gymId', () => {
      const ctx = mockHttpContext({
        user: { id: 'admin-1', role: 'gym_admin', gymId: 'gym-a' },
        params: { gymId: 'gym-b' },
      });
      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('blocks trainer from accessing another gymId', () => {
      const ctx = mockHttpContext({
        user: { id: 'tr-1', role: 'trainer', gymId: 'gym-a' },
        query: { gymId: 'gym-b' },
      });
      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('blocks member from reading another userId via query or body', () => {
      const queryCtx = mockHttpContext({
        user: { id: 'user-1', role: 'member', contact: '+251911000001' },
        query: { userId: 'user-2' },
      });
      expect(() => guard.canActivate(queryCtx)).toThrow(ForbiddenException);

      const bodyCtx = mockHttpContext({
        user: { id: 'user-1', role: 'member', contact: '+251911000001' },
        body: { userId: 'user-2' },
      });
      expect(() => guard.canActivate(bodyCtx)).toThrow(ForbiddenException);
    });

    it('normalizes Ethiopian phone formats when matching member contact', () => {
      const ctx = mockHttpContext({
        user: { id: 'user-1', role: 'member', contact: '+251911223344' },
        params: { contact: '0911223344' },
      });
      expect(guard.canActivate(ctx)).toBe(true);
    });

    it('blocks member from querying another member bills via params.phone', () => {
      const ctx = mockHttpContext({
        user: { id: 'user-1', role: 'member', contact: '+251911223344' },
        params: { phone: '0911999999' },
      });
      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });

    it('allows superadmin across tenants', () => {
      const ctx = mockHttpContext({
        user: { id: 'superadmin', role: 'superadmin' },
        params: { gymId: 'any-gym', userId: 'any-user' },
      });
      expect(guard.canActivate(ctx)).toBe(true);
    });
  });

  describe('DeviceKeyGuard', () => {
    const guard = new DeviceKeyGuard();
    const prevKey = process.env.DEVICE_API_KEY;

    afterEach(() => {
      if (prevKey === undefined) delete process.env.DEVICE_API_KEY;
      else process.env.DEVICE_API_KEY = prevKey;
    });

    it('fails closed when DEVICE_API_KEY is missing', () => {
      delete process.env.DEVICE_API_KEY;
      const ctx = mockHttpContext({ headers: { 'x-device-key': 'anything' } });
      expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
    });

    it('rejects mismatched keys and accepts matching key', () => {
      process.env.DEVICE_API_KEY = 'super-secret-device-key';
      expect(() =>
        guard.canActivate(mockHttpContext({ headers: { 'x-device-key': 'wrong' } })),
      ).toThrow(UnauthorizedException);
      expect(
        guard.canActivate(
          mockHttpContext({ headers: { 'x-device-key': 'super-secret-device-key' } }),
        ),
      ).toBe(true);
    });
  });

  describe('RolesGuard', () => {
    it('blocks caller without required role', () => {
      const reflector = {
        getAllAndOverride: jest
          .fn()
          .mockReturnValueOnce(false)
          .mockReturnValueOnce(['superadmin']),
      } as unknown as Reflector;
      const guard = new RolesGuard(reflector);
      const ctx = mockHttpContext({ user: { role: 'member' } });
      expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException);
    });
  });

  describe('sanitizeAppReturnUrl', () => {
    it('rejects javascript: and untrusted external redirect targets', () => {
      expect(sanitizeAppReturnUrl('javascript:alert(1)')).toBe('haiiluserapp://');
      expect(sanitizeAppReturnUrl('";alert(1);//')).toBe('haiiluserapp://');
      expect(sanitizeAppReturnUrl('https://evil.example/phish')).toBe('haiiluserapp://');
    });

    it('allows mobile deep links and first-party origins', () => {
      expect(sanitizeAppReturnUrl('haiiluserapp://payment-done')).toBe('haiiluserapp://payment-done');
      expect(sanitizeAppReturnUrl('https://haiil.pro.et/gym-os/payment-success')).toBe(
        'https://haiil.pro.et/gym-os/payment-success',
      );
    });
  });
});
