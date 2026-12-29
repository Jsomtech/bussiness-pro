import { getServerI18n } from '@/i18n/server';
import { Card, CardContent } from '@/components/ui/card';

export default function FaqPage() {
  const { locale } = getServerI18n();
  const isSo = locale === 'so';

  const faqs = [
    {
      q: isSo
        ? 'Ganacsi kale ma arki karaa xogta dukaankayga ama macaamiishayda?'
        : 'Can another business see my products, sales, or customers?',
      a: isSo
        ? 'Maya. Ganacsi kasta wuxuu leeyahay goob shaqo oo u gaar ah (Multi-Tenant RLS). Xogtaada si buuxda ayaa loo kala soocay.'
        : 'Never. Every record is isolated at the PostgreSQL Row-Level Security layer and verified server-side against your active membership.',
    },
    {
      q: isSo
        ? 'Sidee ayuu u maamulaa EVC Plus, Zaad, iyo Sahal?'
        : 'How do EVC Plus, Zaad, and Sahal payments work?',
      a: isSo
        ? 'Waxaad ku diiwaangelin kartaa lacag kasta oo moobil ah iyo lambarka tixraaca (Reference), kadibna qaybta Payments ayaad ku hubin kartaa (Reconciliation).'
        : 'Cashiers record mobile-money payments with transaction references and payer numbers at checkout, and accountants reconcile them against provider statements.',
    },
    {
      q: isSo
        ? 'Maxaa dhacaya haddii wakhtiga rukunka (Subscription) iga dhaco?'
        : 'What happens to my records if my subscription expires?',
      a: isSo
        ? 'Xogta ganacsigaaga weligeed lama tirtiro. Waxaad helaysaa muddo dulqaad (Grace Period), isla marka aad cusboonaysiisana halkii ayaad ka sii wadaysaa.'
        : 'J-Som Tech never deletes tenant financial or inventory records due to subscription expiration. Renew anytime to restore full write access.',
    },
    {
      q: isSo
        ? 'Ma ku isticmaali karaa Af-Soomaali iyo Ingiriis labadaba?'
        : 'Can our team switch between Somali and English?',
      a: isSo
        ? 'Haa. Shaqaale kasta wuxuu dooran karaa Af-Soomaali ama English isagoon waxba iska beddelin tirooyinka iyo xogta ganacsiga.'
        : 'Yes. Users can switch between Somali and English at any time without affecting underlying canonical financial data.',
    },
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-3xl font-extrabold text-brand-navy sm:text-4xl">
          {isSo ? 'Su\'aalaha Badanaa La Isweydiiyo (FAQ)' : 'Frequently Asked Questions'}
        </h1>
      </div>

      <div className="space-y-4">
        {faqs.map((f) => (
          <Card key={f.q}>
            <CardContent className="p-6">
              <h3 className="text-base font-bold text-brand-navy">{f.q}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{f.a}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
