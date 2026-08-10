function isLocalHostname(hostname: string) {
  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '::1';
}

export function getPublicOrigin(request: Request) {
  const configuredUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configuredUrl) {
    try {
      const configured = new URL(configuredUrl);
      if (process.env.NODE_ENV !== 'production' || !isLocalHostname(configured.hostname)) {
        return configured.origin;
      }
    } catch {
      console.warn('Ignoring invalid NEXT_PUBLIC_APP_URL');
    }
  }

  const forwardedHost = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const host = forwardedHost || request.headers.get('host');
  if (host) {
    const forwardedProto = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const protocol = forwardedProto || (process.env.NODE_ENV === 'production' ? 'https' : 'http');
    return `${protocol}://${host}`;
  }

  return new URL(request.url).origin;
}
