export const SANDBOX_COOKIE_NAME = 'ganacsi_sandbox_uid';

/**
 * True ONLY when real Supabase credentials are configured in environment variables.
 */
export function isRealSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) return false;
  if (
    url.includes('your-project-ref') ||
    key.includes('your-supabase-anon-key') ||
    !url.startsWith('http')
  ) {
    return false;
  }
  return true;
}

/**
 * Local No-DB Test Sandbox Mode:
 * - Active ONLY locally when real Supabase credentials are NOT yet configured.
 * - Automatically disabled on Vercel (`VERCEL=1`), whenever Supabase env vars are added,
 *   or when `GANACSI_DISABLE_LOCAL_SANDBOX=true`.
 */
export function isLocalSandboxMode(): boolean {
  if (isRealSupabaseConfigured()) return false;
  if (process.env.VERCEL === '1') return false;
  if (process.env.GANACSI_DISABLE_LOCAL_SANDBOX === 'true') return false;
  return true;
}

/**
 * True whenever a working backend (Real Supabase or Local Test Sandbox) is available.
 */
export function isSupabaseConfigured(): boolean {
  return isRealSupabaseConfigured() || isLocalSandboxMode();
}

export function getPublicSupabaseEnv() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://placeholder-unconfigured.supabase.co',
    anonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key',
  };
}
