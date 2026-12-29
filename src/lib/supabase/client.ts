import { createBrowserClient } from '@supabase/ssr';
import { getPublicSupabaseEnv } from './config';

export function createSupabaseBrowserClient() {
  const { url, anonKey } = getPublicSupabaseEnv();
  return createBrowserClient(url, anonKey);
}
