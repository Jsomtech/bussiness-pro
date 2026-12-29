'use server';

import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { LoginSchema, RegisterSchema } from '@/lib/validations/schemas';
import { LOCALE_COOKIE_NAME } from '@/i18n';

export interface ActionState {
  ok: boolean;
  error?: string;
  message?: string;
}

export async function loginAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error:
        'Supabase is not configured in .env.local yet. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  const parsed = LoginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || 'Invalid login credentials.',
    };
  }

  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return {
      ok: false,
      error: error?.message || 'Invalid email or password.',
    };
  }

  // Check if user already has an active tenant membership
  const { data: membership } = await supabase
    .from('tenant_memberships')
    .select('tenant_id, tenants(onboarding_completed)')
    .eq('user_id', data.user.id)
    .eq('status', 'active')
    .limit(1)
    .maybeSingle();

  if (!membership) {
    redirect('/onboarding');
  }

  const nextUrl = String(formData.get('next') || '/app/dashboard');
  const safeNext = nextUrl.startsWith('/') && !nextUrl.startsWith('//') ? nextUrl : '/app/dashboard';
  redirect(safeNext);
}

export async function registerAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error:
        'Supabase is not configured in .env.local yet. Configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.',
    };
  }

  const parsed = RegisterSchema.safeParse({
    fullName: formData.get('fullName'),
    email: formData.get('email'),
    phone: formData.get('phone'),
    password: formData.get('password'),
    preferredLanguage: formData.get('preferredLanguage') || 'so',
  });

  if (!parsed.success) {
    return {
      ok: false,
      error: parsed.error.issues[0]?.message || 'Please review your registration details.',
    };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const supabase = createSupabaseServerClient();

  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${appUrl}/api/auth/callback?next=/onboarding`,
      data: {
        full_name: parsed.data.fullName,
        phone: parsed.data.phone,
        preferred_language: parsed.data.preferredLanguage,
      },
    },
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  cookies().set(LOCALE_COOKIE_NAME, parsed.data.preferredLanguage, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
  });

  if (data.session) {
    redirect('/onboarding');
  }

  return {
    ok: true,
    message:
      parsed.data.preferredLanguage === 'so'
        ? 'Akoonkaaga waa la abuuray! Fadlan hubi iimaylkaaga si aad u xaqiijiso ka hor intaadan bilaabin diiwaangelinta ganacsiga.'
        : 'Account created! Please check your email inbox to verify your address and continue onboarding.',
  };
}

export async function requestPasswordResetAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase connection is not configured yet.' };
  }

  const email = String(formData.get('email') || '').trim();
  if (!email || !email.includes('@')) {
    return { ok: false, error: 'Enter a valid email address.' };
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const supabase = createSupabaseServerClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${appUrl}/api/auth/callback?next=/reset-password`,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    message:
      'If an account matches that email, a password recovery link has been sent.',
  };
}

export async function updatePasswordAction(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  if (!isSupabaseConfigured()) {
    return { ok: false, error: 'Supabase connection is not configured yet.' };
  }

  const password = String(formData.get('password') || '');
  const confirmPassword = String(formData.get('confirmPassword') || '');

  if (password.length < 8) {
    return { ok: false, error: 'New password must be at least 8 characters.' };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: 'Passwords do not match.' };
  }

  const supabase = createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password });

  if (error) {
    return { ok: false, error: error.message };
  }

  redirect('/app/dashboard');
}

export async function signInWithGoogleAction() {
  if (!isSupabaseConfigured()) {
    redirect('/login?error=supabase_unconfigured');
  }
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: `${appUrl}/api/auth/callback?next=/app/dashboard`,
    },
  });

  if (error || !data.url) {
    redirect('/login?error=oauth_unavailable');
  }

  redirect(data.url);
}

export async function logoutAction() {
  if (isSupabaseConfigured()) {
    const supabase = createSupabaseServerClient();
    await supabase.auth.signOut();
  }
  redirect('/login');
}
