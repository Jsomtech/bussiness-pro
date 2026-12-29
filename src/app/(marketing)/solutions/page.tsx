import Link from 'next/link';
import { getServerI18n } from '@/i18n/server';
import { Card, CardContent } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';

export default function SolutionsPage() {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';

  const verticals = [
    {
      name: isSo ? 'Dukaamada & Supermarkets-ka' : 'Supermarkets & Mini-Markets',
      body: isSo
        ? 'Iibka degdegga ah ee barcode-ka, xakameynta kaydka kumanaanka shay, iyo xisaab-xirka khasnajiyada.'
        : 'High-speed barcode POS, low-stock alerts across thousands of SKUs, and cashier shift tracking.',
    },
    {
      name: isSo ? 'Farmashiyeyaasha & Caafimaadka' : 'Pharmacies & Healthcare Retail',
      body: isSo
        ? 'La soco tirada daawooyinka, alaab-qeybiyeyaasha, iyo rasiidyada rasmiga ah.'
        : 'Accurate unit tracking, supplier purchase orders, and traceable stock adjustment logs.',
    },
    {
      name: isSo ? 'Jumladleyda & Qalabka Dhismaha' : 'Wholesalers & Hardware Stores',
      body: isSo
        ? 'Maamul iibka deynta ah, qayb-bixinta macaamiisha, bakhaarada badan, iyo bayaanka xisaabaadka.'
        : 'Manage B2B credit sales, partial collections, multi-warehouse stock locations, and customer statements.',
    },
    {
      name: isSo ? 'Qalabka Korontada & Dharka' : 'Electronics & Apparel Shops',
      body: isSo
        ? 'Maamul SKU kasta, qiimo-dhimista la oggol yahay, iyo warbixinada faa\'iidada laan kasta.'
        : 'Track SKU margins, enforce discount permission thresholds, and compare branch profitability.',
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold text-brand-navy sm:text-4xl">
        {isSo ? 'Xalalka Ku Habboon Nooc Kasta oo Ganacsi' : 'Solutions by Business Sector'}
      </h1>
      <p className="mt-3 max-w-2xl text-base text-slate-600">
        {isSo
          ? 'Ganacsi Pro waxaa loo qaabeeyay inay u fududaato dukaan yar, isla markaana awood buuxda siiso shirkad laamo badan leh.'
          : 'Simple enough for a neighborhood shop owner in Baidoa, powerful enough for a multi-branch enterprise in Mogadishu.'}
      </p>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {verticals.map((v) => (
          <Card key={v.name}>
            <CardContent className="p-6">
              <h3 className="text-lg font-bold text-brand-navy">{v.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{v.body}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-10">
        <Link href="/register" className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}>
          {t.common.startFreeTrial}
        </Link>
      </div>
    </div>
  );
}
