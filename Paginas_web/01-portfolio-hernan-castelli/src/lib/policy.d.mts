export const ADMIN_EMAIL: string;
export function isAllowedAdmin(user: {email?: string; app_metadata?: {provider?: string}} | null): boolean;
export function safeWebUrl(value: string): string;
