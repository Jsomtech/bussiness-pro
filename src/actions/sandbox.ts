'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { isLocalSandboxMode, SANDBOX_COOKIE_NAME } from '@/lib/supabase/config';
import { resetLocalSandboxDb } from '@/lib/supabase/local-sandbox';
import { BRANCH_COOKIE_NAME } from '@/i18n';

export async function resetLocalSandboxAction() {
  if (!isLocalSandboxMode()) {
    return;
  }
  resetLocalSandboxDb();
  cookies().set(SANDBOX_COOKIE_NAME, '', { path: '/', maxAge: 0 });
  cookies().set(BRANCH_COOKIE_NAME, '', { path: '/', maxAge: 0 });
  redirect('/register');
}
