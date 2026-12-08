const ALLOWED_WEB_HOSTS = new Set([
  'haiil.pro.et',
  'www.haiil.pro.et',
  'haiil-gym-os.vercel.app',
  'localhost',
  '127.0.0.1',
]);

/**
 * Validates Chapa/PayPal return URLs to prevent reflected XSS and open redirects.
 * Only allows the mobile app's deep-link schemes and known first-party web origins.
 */
export function sanitizeAppReturnUrl(
  candidate?: string,
  fallback = 'haiiluserapp://',
): string {
  const clean = String(candidate || '').trim();
  if (!clean) return fallback;

  const lower = clean.toLowerCase();
  if (lower.startsWith('haiiluserapp://') || lower.startsWith('exp://')) {
    return clean;
  }

  try {
    const parsed = new URL(clean);
    if (
      (parsed.protocol === 'https:' || parsed.protocol === 'http:') &&
      ALLOWED_WEB_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      return parsed.toString();
    }
  } catch {
    // Reject malformed URLs
  }

  return fallback;
}
