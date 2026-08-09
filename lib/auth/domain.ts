const EUREKA_EMAIL_DOMAIN = 'eureka-digital.co.uk';

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = normalizeEmail(email);
  const parts = normalized.split('@');
  return parts.length === 2 && Boolean(parts[0]) && parts[1] === EUREKA_EMAIL_DOMAIN;
}
