import Link from 'next/link';
import { getServerI18n } from '@/i18n/server';
import { ForgotPasswordForm } from '@/components/modules/AuthForms';
import { Card, CardContent } from '@/components/ui/card';

export default function ForgotPasswordPage() {
  const { locale } = getServerI18n();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {locale === 'so' ? 'Soo Celinta Furaha Sirta' : 'Password Recovery'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {locale === 'so'
            ? 'Geli iimaylka akoonkaaga si laguu soo diro xiriiriyaha dib-u-dejinta furaha sirta.'
            : 'Enter your registered email address to receive a secure password reset link.'}
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <ForgotPasswordForm locale={locale} />
        </CardContent>
      </Card>

      <p className="text-center text-sm text-slate-600">
        <Link href="/login" className="font-semibold text-brand-blue hover:underline">
          {locale === 'so' ? '← Ku laabo Soo Galidda' : '← Back to Sign In'}
        </Link>
      </p>
    </div>
  );
}
