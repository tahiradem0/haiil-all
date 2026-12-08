import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';

/**
 * Defence-in-depth tenant/identity isolation.
 *
 * Even if a route forgets an explicit ownership check, a gym admin can never
 * act on another gym and a member can never act on another member's contact.
 * Super admins bypass the check by design.
 */
function canonicalContact(raw: unknown): string {
  const clean = String(raw || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) return clean.toLowerCase();
  const compact = clean.replace(/[\s\-()]/g, '');
  if (/^0[79]\d{8}$/.test(compact)) {
    return `+251${compact.slice(1)}`;
  }
  if (/^251[79]\d{8}$/.test(compact)) {
    return `+${compact}`;
  }
  return compact;
}

@Injectable()
export class ScopeGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user || user.role === 'superadmin') return true;

    const gymIds = [
      request.params?.gymId,
      request.body?.gymId,
      request.query?.gymId,
    ].filter(Boolean);

    if (
      (user.role === 'gym_admin' || user.role === 'member' || user.role === 'trainer') &&
      user.gymId
    ) {
      for (const gymId of gymIds) {
        if (gymId !== user.gymId) {
          throw new ForbiddenException('You can only access your own gym.');
        }
      }
    }

    if (user.role === 'member') {
      const contacts = [
        request.params?.contact,
        request.params?.phone,
        request.body?.contact,
        request.body?.phone,
        request.query?.contact,
        request.query?.phone,
      ].filter(Boolean);

      const userCanonical = canonicalContact(user.contact);
      for (const contact of contacts) {
        if (userCanonical && canonicalContact(contact) !== userCanonical) {
          throw new ForbiddenException('You can only access your own profile.');
        }
      }

      const targetUserIds = [
        request.params?.userId,
        request.query?.userId,
        request.body?.userId,
        request.params?.appUserId,
        request.body?.appUserId,
      ].filter(Boolean);
      for (const targetUserId of targetUserIds) {
        if (user.id && targetUserId !== user.id) {
          throw new ForbiddenException('You can only access your own data.');
        }
      }
    }

    if (user.role === 'affiliate') {
      const targetUserIds = [
        request.params?.appUserId,
        request.body?.appUserId,
        request.params?.userId,
      ].filter(Boolean);
      for (const targetUserId of targetUserIds) {
        if (user.id && targetUserId !== user.id) {
          throw new ForbiddenException('You can only access your own affiliate account.');
        }
      }
    }

    return true;
  }
}
