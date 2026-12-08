import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/**
 * Marks a route (or an entire controller) as publicly accessible.
 * The global JwtAuthGuard skips authentication when this metadata is present.
 */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
