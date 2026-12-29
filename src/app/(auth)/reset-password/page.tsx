import { getServerI18n } from '@/i18n/server';
import { ResetPasswordForm } from '@/components/modules/AuthForms';
import { Card, CardContent } from '@/components/ui/card';

export default function ResetPasswordPage() {
  const { locale } = getServerI18n();

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-extrabold tracking-tight text-brand-navy">
          {locale === 'so' ? 'Sameyso Fure Sir Cusub' : 'Set New Password'}
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          {locale === 'so'
            ? 'Dooro fure sir ah oo adag oo ka kooban ugu yaraan 8 xaraf.'
            : 'Choose a strong new password of at least 8 characters.'}
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <ResetPasswordForm locale={locale} />
        </CardContent>
      </Card>
    </div>
  );
}
