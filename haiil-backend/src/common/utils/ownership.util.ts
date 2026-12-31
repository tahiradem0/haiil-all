import { ForbiddenException } from '@nestjs/common';

export type HaiilAuthUser = {
  id?: string;
  sub?: string;
  role?: string;
  contact?: string;
  gymId?: string;
};

const PRIVILEGED_ROLES = new Set(['superadmin', 'gym_admin', 'trainer']);

/** Normalizes phone/email contacts so ownership checks work across formats. */
export function canonicalContact(raw: unknown): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';
  if (clean.includes('@')) return clean.toLowerCase();
  const compact = clean.replace(/[\s\-()]/g, '');
  if (/^0[79]\d{8}$/.test(compact)) return `+251${compact.slice(1)}`;
  if (/^[79]\d{8}$/.test(compact)) return `+251${compact}`;
  if (/^251[79]\d{8}$/.test(compact)) return `+${compact}`;
  return compact;
}

export function isPrivilegedUser(user?: HaiilAuthUser | null): boolean {
  return PRIVILEGED_ROLES.has(String(user?.role || ''));
}

/**
 * Members (and other non-staff roles) may only act on their own contact.
 * Staff roles (gym_admin, superadmin, trainer) retain cross-member access.
 */
export function assertOwnContact(
  user: HaiilAuthUser | null | undefined,
  contact: string | null | undefined,
  message = 'You can only access your own account.',
): void {
  if (!user || isPrivilegedUser(user)) return;
  const target = canonicalContact(contact);
  if (!target) return;
  const own = canonicalContact(user.contact);
  if (!own || own !== target) {
    throw new ForbiddenException(message);
  }
}

/** Members (and affiliates) may only act on their own user id. */
export function assertOwnUserId(
  user: HaiilAuthUser | null | undefined,
  userId: string | null | undefined,
  message = 'You can only access your own account.',
): void {
  if (!user || isPrivilegedUser(user)) return;
  const target = String(userId ?? '').trim();
  if (!target) return;
  const ownId = String(user.id ?? user.sub ?? '').trim();
  if (!ownId || ownId !== target) {
    throw new ForbiddenException(message);
  }
}
