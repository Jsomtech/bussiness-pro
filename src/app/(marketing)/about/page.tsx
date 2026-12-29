import { getServerI18n } from '@/i18n/server';
import { Card, CardContent } from '@/components/ui/card';

export default function AboutPage() {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
      <div>
        <span className="text-xs font-bold uppercase tracking-widest text-brand-blue">
          J-Som Tech
        </span>
        <h1 className="mt-2 text-3xl font-extrabold text-brand-navy sm:text-4xl">
          {isSo ? 'Ku Saabsan Ganacsi Pro & J-Som Tech' : 'About Ganacsi Pro & J-Som Tech'}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-slate-600">
          {isSo
            ? 'Ganacsi Pro waa barnaamij casri ah oo maamulka ganacsiga ah (Cloud SaaS) oo ay dhistay iska lehna shirkadda tignoolajiyada ee J-Som Tech. Hadafkayagu waa in ganacsade kasta oo Soomaaliyeed — laga bilaabo Baydhabo iyo Muqdisho ilaa gobollada dalka — uu helo nidaam la isku halleyn karo oo uu ku maamulo iibka, kaydka, deymaha, shaqaalaha, iyo faa\'iidada.'
            : 'Ganacsi Pro is a flagship multi-tenant business management platform owned and engineered by J-Som Tech. Our mission is to equip Somali and East African entrepreneurs—starting in Baidoa and Mogadishu—with reliable, secure, international-grade software tailored to local cash, credit, and mobile-money realities.'}
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-bold text-brand-navy">
              {isSo ? 'Aragtidayada (Vision)' : 'Our Vision'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {t.brand.slogan} — {t.brand.altSlogan}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <h3 className="text-lg font-bold text-brand-navy">
              {isSo ? 'Ammaanka & Kalsoonida' : 'Security & Data Ownership'}
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              {isSo
                ? 'Ganacsi kasta wuxuu leeyahay xog u gaar ah oo lagu ilaaliyay PostgreSQL Row-Level Security. Ganacsi kale marna ma arki karo xogtaada.'
                : 'Every business operates inside a cryptographically isolated workspace enforced at the database layer via PostgreSQL Row-Level Security.'}
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
