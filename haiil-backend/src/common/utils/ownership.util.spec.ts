import { ForbiddenException } from '@nestjs/common';
import {
  assertOwnContact,
  assertOwnUserId,
  canonicalContact,
} from './ownership.util';

describe('ownership.util', () => {
  describe('canonicalContact', () => {
    it('normalizes Ethiopian phone variants and emails', () => {
      expect(canonicalContact('0912345678')).toBe('+251912345678');
      expect(canonicalContact('+251 912 345 678')).toBe('+251912345678');
      expect(canonicalContact('251912345678')).toBe('+251912345678');
      expect(canonicalContact('912345678')).toBe('+251912345678');
      expect(canonicalContact('User@Example.com')).toBe('user@example.com');
      expect(canonicalContact('   ')).toBe('');
    });
  });

  describe('assertOwnContact', () => {
    const member = { id: 'u1', role: 'member', contact: '0912345678' };

    it('allows a member to access their own contact in any phone format', () => {
      expect(() => assertOwnContact(member, '+251912345678')).not.toThrow();
      expect(() => assertOwnContact(member, '0912345678')).not.toThrow();
    });

    it('blocks a member from accessing another contact', () => {
      expect(() => assertOwnContact(member, '0912000000')).toThrow(ForbiddenException);
    });

    it('fails closed when the member token has no contact', () => {
      expect(() => assertOwnContact({ id: 'u1', role: 'member' }, '0912345678')).toThrow(
        ForbiddenException,
      );
    });

    it('lets staff roles act on any contact', () => {
      expect(() => assertOwnContact({ id: 'a1', role: 'gym_admin' }, '0912000000')).not.toThrow();
      expect(() => assertOwnContact({ id: 's1', role: 'superadmin' }, '0912000000')).not.toThrow();
      expect(() => assertOwnContact({ id: 't1', role: 'trainer' }, '0912000000')).not.toThrow();
    });
  });

  describe('assertOwnUserId', () => {
    it('allows only self for members and affiliates', () => {
      expect(() => assertOwnUserId({ id: 'u1', role: 'member' }, 'u1')).not.toThrow();
      expect(() => assertOwnUserId({ id: 'u1', role: 'member' }, 'u2')).toThrow(ForbiddenException);
      expect(() => assertOwnUserId({ id: 'a1', role: 'affiliate' }, 'a2')).toThrow(ForbiddenException);
    });

    it('supports tokens that only carry the sub claim', () => {
      expect(() => assertOwnUserId({ sub: 'u1', role: 'member' }, 'u1')).not.toThrow();
      expect(() => assertOwnUserId({ sub: 'u1', role: 'member' }, 'u2')).toThrow(ForbiddenException);
    });

    it('lets staff roles query any user id', () => {
      expect(() => assertOwnUserId({ id: 'g1', role: 'gym_admin' }, 'u2')).not.toThrow();
      expect(() => assertOwnUserId({ id: 's1', role: 'superadmin' }, 'u2')).not.toThrow();
    });
  });
});
