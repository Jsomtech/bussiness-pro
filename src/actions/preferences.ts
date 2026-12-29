'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { BRANCH_COOKIE_NAME, LOCALE_COOKIE_NAME, normalizeLocale } from '@/i18n';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function setLanguagePreferenceAction(localeInput: string) {
  const locale = normalizeLocale(localeInput);
  cookies().set(LOCALE_COOKIE_NAME, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    httpOnly: false,
  });

  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('profiles')
        .update({ preferred_language: locale })
        .eq('id', user.id);
    }
  }

  revalidatePath('/', 'layout');
  return { ok: true, locale };
}

export async function setActiveBranchAction(branchIdOrAll: string) {
  const safeVal = branchIdOrAll === 'all' ? 'all' : branchIdOrAll.trim();
  cookies().set(BRANCH_COOKIE_NAME, safeVal, {
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
    sameSite: 'lax',
    httpOnly: true,
  });

  revalidatePath('/app', 'layout');
  return { ok: true };
}
