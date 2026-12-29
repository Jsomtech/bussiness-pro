import Link from 'next/link';
import { getServerI18n } from '@/i18n/server';
import { isRealSupabaseConfigured } from '@/lib/supabase/config';
import { SupabaseConfigBanner } from '@/components/layout/SupabaseConfigBanner';
import { RegisterForm } from '@/components/modules/AuthForms';
import { Card, CardContent } from '@/components/ui/card';

export default function RegisterPage() {
  const { locale } = getServerI18n();
  const realDb = isRealSupabaseConfigured();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {locale === 'so'
            ? 'Abuur Akoonka Ganacsigaaga'
            : 'Create Your Ganacsi Pro Account'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {locale === 'so'
            ? 'Tallaabada 1 ee 11: Diiwaangeli akoonka mulkiilaha si aad u hesho goob shaqo oo u gaar ah ganacsigaaga.'
            : 'Step 1 of 11: Register your owner account to launch an isolated business workspace.'}
        </p>
      </div>

      {!realDb && <SupabaseConfigBanner locale={locale} />}

      <Card>
        <CardContent className="pt-6">
          <RegisterForm locale={locale} />
        </CardContent>
      </Card>

      <p className="text-center text-sm text-slate-600">
        {locale === 'so' ? 'Horey akoon ma u lahayd?' : 'Already registered?'}{' '}
        <Link href="/login" className="font-semibold text-brand-blue hover:underline">
          {locale === 'so' ? 'Soo Gal Halkan' : 'Sign In'}
        </Link>
      </p>
    </div>
  );
}
