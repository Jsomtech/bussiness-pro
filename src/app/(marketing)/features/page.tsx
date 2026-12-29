import Link from 'next/link';
import { getServerI18n } from '@/i18n/server';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';
import { CheckCircle2 } from 'lucide-react';

export default function FeaturesPage() {
  const { locale, t } = getServerI18n();
  const isSo = locale === 'so';

  const modules = [
    {
      title: isSo ? '1. POS & Qaansheegyada' : '1. Point of Sale (POS) & Receipts',
      items: isSo
        ? ['Iskaanka Barcode & Raadinta degdegga ah', 'Iibka Caddaanka, Qayb-bixinta, iyo Deynta', 'Rasiid daabacaad & PDF', 'Maamulka Alaab-celinta (Returns & Refunds)']
        : ['Barcode scanning & instant SKU search', 'Cash, partial payment, and credit sales', 'Printable thermal/A4 & PDF receipts', 'Audited returns & refund workflow'],
    },
    {
      title: isSo ? '2. Alaabta & Diiwaanka Kaydka' : '2. Product Catalog & Stock Ledger',
      items: isSo
        ? ['Qiimaha iibsiga, iibinta & heerka ugu yar ee kaydka', 'Diiwaan dhaqdhaqaaq oo aan la tirtiri karin', 'Tirinta kaydka (Stock Counts) & Sixitaanka', 'Wareejinta alaabta ee laamaha']
        : ['Cost price, selling price & minimum stock alerts', 'Immutable stock movement ledger', 'Physical stock counts & variance tracking', 'Inter-branch stock transfers'],
    },
    {
      title: isSo ? '3. Macaamiisha & Alaab-qeybiyeyaasha' : '3. Customers, Suppliers & Purchasing',
      items: isSo
        ? ['Diiwaanka deymaha macaamiisha & bixinta', 'Caddeymaha xisaabta (Statements)', 'Dalabka iibsiga (Purchase Orders) & Guddoonka alaabta', 'Xisaabta lagu leeyahay ganacsiga']
        : ['Customer credit balances & payment collection', 'Customer & supplier ledger statements', 'Purchase orders & idempotent goods receipts', 'Payables tracking separate from expenses'],
    },
    {
      title: isSo ? '4. Lacagaha, Kharashaadka & Warbixinada' : '4. Payments, Expenses & 15 Reports',
      items: isSo
        ? ['Diiwaangelinta EVC Plus, Zaad, Sahal, Caddaan & Bangi', 'Ansixinta kharashaadka & lifaaqa rasiidka', '15 Warbixin maaliyadeed (CSV & PDF)', 'Ammaanka xogta ganacsi kasta (Multi-Tenant RLS)']
        : ['Manual recording & reconciliation for EVC Plus, Zaad, Sahal, Cash & Bank', 'Expense categories, receipt uploads & approvals', '15 Operational & P&L Estimate reports (CSV/PDF)', 'Strict Row-Level Security tenant isolation'],
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <h1 className="text-3xl font-extrabold text-brand-navy sm:text-4xl">
          {isSo ? 'Astaamaha Dhammaystiran ee Ganacsi Pro' : 'Complete Platform Features'}
        </h1>
        <p className="mt-3 text-base text-slate-600">
          {isSo
            ? 'Nidaam kasta oo ganacsigaagu u baahan yahay oo lagu dhisay ammaan iyo hufnaan heer caalami ah.'
            : 'Every operational module engineered with atomic financial consistency and Somali-first usability.'}
        </p>
      </div>

      <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2">
        {modules.map((m) => (
          <Card key={m.title}>
            <CardHeader>
              <CardTitle>{m.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5 text-sm text-slate-700">
                {m.items.map((item) => (
                  <li key={item} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-blue" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-12">
        <Link href="/register" className={cn(buttonVariants({ variant: 'primary', size: 'lg' }))}>
          {t.common.startFreeTrial}
        </Link>
      </div>
    </div>
  );
}
