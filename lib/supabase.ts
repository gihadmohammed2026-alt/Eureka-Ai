'use client';

import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';

const EUREKA_EMAIL_DOMAIN = '@eureka-digital.co.uk';

let _client: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

export function isAllowedEmail(email: string | null | undefined): boolean {
  return Boolean(email && email.toLowerCase().endsWith(EUREKA_EMAIL_DOMAIN));
}

export function getSupabase(): SupabaseClient {
  if (_client) return _client;
  if (typeof window === 'undefined') {
    throw new Error('Supabase client can only be used in the browser');
  }
  _client = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL || '',
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
  );
  return _client;
}
