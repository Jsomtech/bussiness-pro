import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { getPublicSupabaseEnv, isLocalSandboxMode } from './config';
import { createLocalSandboxClient } from './local-sandbox';

export function createSupabaseServerClient() {
  if (isLocalSandboxMode()) {
    return createLocalSandboxClient() as unknown as ReturnType<typeof createServerClient>;
  }

  const cookieStore = cookies();
  const { url, anonKey } = getPublicSupabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      get(name: string) {
        return cookieStore.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value, ...options });
        } catch {
          // Called from a Server Component where response cookies are read-only
        }
      },
      remove(name: string, options: CookieOptions) {
        try {
          cookieStore.set({ name, value: '', ...options });
        } catch {
          // Called from a Server Component where response cookies are read-only
        }
      },
    },
  });
}

/**
 * STRICTLY SERVER-ONLY Service Role Client.
 * Used exclusively after `requirePlatformAdmin()` verifies J-Som Tech Super Admin status,
 * and paired with mandatory immutable audit logging.
 */
export function createServiceRoleClient() {
  if (typeof window !== 'undefined') {
    throw new Error('SECURITY VIOLATION: Service role client cannot run in browser context.');
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey || serviceKey.includes('your-supabase-service-role-key')) {
    throw new Error(
      'SUPABASE_SERVICE_ROLE_KEY is not configured on the server. Add it to .env.local for Super Admin privileged operations.'
    );
  }
  return createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
