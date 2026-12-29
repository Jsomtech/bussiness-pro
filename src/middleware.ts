import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import {
  isRealSupabaseConfigured,
  isLocalSandboxMode,
  getPublicSupabaseEnv,
  SANDBOX_COOKIE_NAME,
} from '@/lib/supabase/config';

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const pathname = request.nextUrl.pathname;
  const isProtectedPath =
    pathname.startsWith('/app') ||
    pathname.startsWith('/onboarding') ||
    pathname.startsWith('/admin');

  // Local No-DB Test Sandbox Mode (automatically disabled when Supabase env vars or VERCEL=1 exist)
  if (isLocalSandboxMode()) {
    const sandboxUid = request.cookies.get(SANDBOX_COOKIE_NAME)?.value;
    if (isProtectedPath && !sandboxUid) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.searchParams.set('next', pathname);
      return NextResponse.redirect(loginUrl);
    }
    if ((pathname === '/login' || pathname === '/register') && sandboxUid) {
      const appUrl = request.nextUrl.clone();
      appUrl.pathname = '/app/dashboard';
      return NextResponse.redirect(appUrl);
    }
    return response;
  }

  if (!isRealSupabaseConfigured()) {
    return response;
  }

  const { url, anonKey } = getPublicSupabaseEnv();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      get(name: string) {
        return request.cookies.get(name)?.value;
      },
      set(name: string, value: string, options: CookieOptions) {
        request.cookies.set({ name, value, ...options });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        response.cookies.set({ name, value, ...options });
      },
      remove(name: string, options: CookieOptions) {
        request.cookies.set({ name, value: '', ...options });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        response.cookies.set({ name, value: '', ...options });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (isProtectedPath && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  if ((pathname === '/login' || pathname === '/register') && user) {
    const appUrl = request.nextUrl.clone();
    appUrl.pathname = '/app/dashboard';
    return NextResponse.redirect(appUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icons/.*|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
