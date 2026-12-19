export const ADMIN_EMAIL = 'hernanci32@gmail.com';
export function isAllowedAdmin(user) {
  return Boolean(user && user.email?.toLowerCase() === ADMIN_EMAIL && user.app_metadata?.provider === 'google');
}
export function safeWebUrl(value) {
  if (!value) return '';
  try { const url = new URL(value); return ['https:', 'http:'].includes(url.protocol) ? url.href : ''; } catch { return ''; }
}
