import { getServerI18n } from '@/i18n/server';
import { Card, CardContent } from '@/components/ui/card';
import { Mail, Phone, MapPin } from 'lucide-react';

export default function ContactPage() {
  const { locale } = getServerI18n();
  const isSo = locale === 'so';

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-brand-navy sm:text-4xl">
          {isSo ? 'La Soo Xiriir Kooxda J-Som Tech' : 'Contact J-Som Tech'}
        </h1>
        <p className="mt-2 text-base text-slate-600">
          {isSo
            ? 'Ma rabtaa hirgelin gaar ah, tababar shaqaale, ama xirmada Enterprise? Nala soo xiriir.'
            : 'Need guided onboarding for your shop, supermarket, or multi-branch company? Reach out to our team.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <Card>
          <CardContent className="p-6 space-y-2">
            <MapPin className="h-5 w-5 text-brand-blue" />
            <h3 className="font-bold text-brand-navy">{isSo ? 'Xafiisyada' : 'Locations'}</h3>
            <p className="text-sm text-slate-600">Baidoa & Mogadishu, Somalia</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 space-y-2">
            <Mail className="h-5 w-5 text-brand-blue" />
            <h3 className="font-bold text-brand-navy">{isSo ? 'Iimaylka' : 'Support Email'}</h3>
            <p className="text-sm text-slate-600">
              {process.env.SUPPORT_CONTACT_EMAIL || 'support@jsomtech.so'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6 space-y-2">
            <Phone className="h-5 w-5 text-brand-blue" />
            <h3 className="font-bold text-brand-navy">{isSo ? 'Taleefanka' : 'Phone / WhatsApp'}</h3>
            <p className="text-sm text-slate-600">
              {process.env.SUPPORT_CONTACT_PHONE || '+252 61 0000000'}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
