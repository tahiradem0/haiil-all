import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

export type HaiilRole =
  | 'superadmin'
  | 'gym_admin'
  | 'member'
  | 'trainer'
  | 'affiliate';

/**
 * Restricts a route (or controller) to the given roles.
 * The global RolesGuard reads this metadata after JwtAuthGuard has attached req.user.
 */
export const Roles = (...roles: HaiilRole[]) => SetMetadata(ROLES_KEY, roles);
