import Link from 'next/link';
import { getServerI18n } from '@/i18n/server';
import { isRealSupabaseConfigured } from '@/lib/supabase/config';
import { SupabaseConfigBanner } from '@/components/layout/SupabaseConfigBanner';
import { LoginForm } from '@/components/modules/AuthForms';
import { Card, CardContent } from '@/components/ui/card';

export default function LoginPage({
  searchParams,
}: {
  searchParams?: { next?: string };
}) {
  const { locale } = getServerI18n();
  const realDb = isRealSupabaseConfigured();
  const googleEnabled = process.env.NEXT_PUBLIC_ENABLE_GOOGLE_AUTH === 'true';

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {locale === 'so' ? 'Ku Soo Dhawoow Ganacsi Pro' : 'Sign in to Ganacsi Pro'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {locale === 'so'
            ? 'Geli iimaylkaaga iyo furaha sirta si aad u maamusho ganacsigaaga.'
            : 'Enter your verified business credentials to access your isolated workspace.'}
        </p>
      </div>

      {!realDb && <SupabaseConfigBanner locale={locale} />}

      <Card>
        <CardContent className="pt-6">
          <LoginForm
            locale={locale}
            nextPath={searchParams?.next || '/app/dashboard'}
            googleEnabled={googleEnabled}
          />
        </CardContent>
      </Card>

      <p className="text-center text-sm text-slate-600">
        {locale === 'so' ? 'Weli akoon ma lihid?' : "Don't have a workspace yet?"}{' '}
        <Link href="/register" className="font-semibold text-brand-blue hover:underline">
          {locale === 'so' ? 'Bilow Tijaabo Bilaash ah' : 'Start Free Trial'}
        </Link>
      </p>
    </div>
  );
}
